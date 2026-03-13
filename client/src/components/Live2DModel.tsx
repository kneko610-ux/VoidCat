import { useEffect, useRef, useState, useCallback, forwardRef, useImperativeHandle } from "react";

const MODEL_PATH = "/live2d/void_cat/void_cat.model3.json";

export interface Live2DModelHandle {
  setExpression: (name: string) => void;
  resetExpression: () => void;
  getExpressionNames: () => string[];
}

interface Live2DModelProps {
  width?: number;
  height?: number;
  className?: string;
}

const Live2DModelComponent = forwardRef<Live2DModelHandle, Live2DModelProps>(
  ({ width, height, className }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const appRef = useRef<any>(null);
    const modelRef = useRef<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [currentExpression, setCurrentExpression] = useState<string>("neutral");

    useImperativeHandle(ref, () => ({
      setExpression: (name: string) => {
        if (modelRef.current) {
          try {
            const idx = modelRef.current.internalModel.motionManager.expressionManager?.definitions?.findIndex(
              (d: any) => d.Name === name
            );
            if (idx !== undefined && idx >= 0) {
              modelRef.current.expression(idx);
              setCurrentExpression(name);
            }
          } catch (e) {
            console.warn("Failed to set expression:", name, e);
          }
        }
      },
      resetExpression: () => {
        if (modelRef.current) {
          try {
            modelRef.current.expression(undefined);
            setCurrentExpression("neutral");
          } catch (e) {
            console.warn("Failed to reset expression:", e);
          }
        }
      },
      getExpressionNames: () => {
        if (modelRef.current) {
          try {
            const defs = modelRef.current.internalModel.motionManager.expressionManager?.definitions;
            if (defs) {
              return defs.map((d: any) => d.Name);
            }
          } catch (e) {
            console.warn("Failed to get expression names:", e);
          }
        }
        return [];
      },
    }));

    const initLive2D = useCallback(async () => {
      if (!canvasRef.current || !containerRef.current) return;

      try {
        const PIXI = await import("pixi.js");
        (window as any).PIXI = PIXI;

        const { Live2DModel } = await import("pixi-live2d-display/cubism4");

        const container = containerRef.current;
        const parent = container.parentElement;
        let w = width || container.clientWidth || parent?.clientWidth || 400;
        let h = height || container.clientHeight || parent?.clientHeight || 500;

        if (w < 10) w = 400;
        if (h < 10) h = 500;

        const app = new PIXI.Application({
          view: canvasRef.current,
          width: w,
          height: h,
          backgroundAlpha: 0,
          resolution: window.devicePixelRatio || 1,
          autoDensity: true,
          antialias: true,
        });
        appRef.current = app;

        const model = await Live2DModel.from(MODEL_PATH, {
          autoInteract: false,
        });
        modelRef.current = model;

        model.eventMode = "none";
        model.interactiveChildren = false;

        const origW = model.width;
        const origH = model.height;
        const scale = Math.min(w / origW, h / origH) * 0.85;
        model.scale.set(scale);
        model.anchor.set(0.5, 0.5);
        model.x = w / 2;
        model.y = h / 2;

        app.stage.addChild(model as any);

        const onMouseMove = (e: MouseEvent) => {
          if (!containerRef.current || !modelRef.current) return;
          const rect = containerRef.current.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          modelRef.current.focus(x, y);
        };
        container.addEventListener("mousemove", onMouseMove);

        const onTap = () => {
          if (modelRef.current) {
            modelRef.current.tap(w / 2, h / 2);
          }
        };
        container.addEventListener("click", onTap);

        setLoading(false);

        return () => {
          container.removeEventListener("mousemove", onMouseMove);
          container.removeEventListener("click", onTap);
        };
      } catch (e: any) {
        console.error("Live2D initialization failed:", e);
        const msg = e?.message || e?.reason?.message || String(e);
        if (msg.includes("Texture") || msg.includes("texture") || msg.includes("404") || msg.includes("Event")) {
          setError("Waiting for texture file (void_cat.2048/texture_00.png)");
        } else {
          setError(msg || "Failed to load Live2D model");
        }
        setLoading(false);
      }
    }, [width, height]);

    useEffect(() => {
      let cleanup: (() => void) | undefined;

      const timer = setTimeout(() => {
        initLive2D().then((fn) => {
          cleanup = fn;
        });
      }, 100);

      return () => {
        clearTimeout(timer);
        cleanup?.();
        if (appRef.current) {
          try {
            appRef.current.destroy(true);
          } catch (e) {
            // ignore
          }
          appRef.current = null;
        }
        modelRef.current = null;
      };
    }, [initLive2D]);

    useEffect(() => {
      const handleResize = () => {
        if (!containerRef.current || !appRef.current || !modelRef.current) return;
        const parent = containerRef.current.parentElement;
        let w = width || containerRef.current.clientWidth || parent?.clientWidth || 400;
        let h = height || containerRef.current.clientHeight || parent?.clientHeight || 500;
        if (w < 10) w = 400;
        if (h < 10) h = 500;

        appRef.current.renderer.resize(w, h);

        const model = modelRef.current;
        model.scale.set(1);
        const origW = model.width;
        const origH = model.height;
        const scale = Math.min(w / origW, h / origH) * 0.85;
        model.scale.set(scale);
        model.x = w / 2;
        model.y = h / 2;
      };

      window.addEventListener("resize", handleResize);

      let observer: ResizeObserver | null = null;
      if (containerRef.current?.parentElement) {
        observer = new ResizeObserver(handleResize);
        observer.observe(containerRef.current.parentElement);
      }

      return () => {
        window.removeEventListener("resize", handleResize);
        observer?.disconnect();
      };
    }, [width, height]);

    if (error) {
      return (
        <div
          className={`flex items-center justify-center bg-card ${className || ""}`}
          data-testid="live2d-fallback"
        >
          <div className="text-center">
            <img
              src="/voidcat.png"
              alt="Void Cat"
              className="w-48 h-48 object-contain mx-auto mb-4 animate-pulse"
            />
            <p className="text-muted-foreground text-sm">{error}</p>
          </div>
        </div>
      );
    }

    return (
      <div
        ref={containerRef}
        className={`relative ${className || ""}`}
        data-testid="live2d-container"
      >
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center z-10">
            <div className="text-center">
              <div className="w-16 h-16 border-2 border-[#FFDAB9]/30 border-t-[#D4A574] rounded-full animate-spin mb-3" />
              <p className="text-muted-foreground text-sm font-mono">loading familiar...</p>
            </div>
          </div>
        )}
        <canvas
          ref={canvasRef}
          className="w-full h-full"
          style={{ display: loading ? "none" : "block" }}
          data-testid="live2d-canvas"
        />
        {!loading && !error && (
          <div className="absolute bottom-3 left-3 px-2 py-1 bg-secondary/80 rounded text-xs text-[#D4A574]/70 font-mono" data-testid="text-current-expression">
            {currentExpression}
          </div>
        )}
      </div>
    );
  }
);

Live2DModelComponent.displayName = "Live2DModel";

export default Live2DModelComponent;
