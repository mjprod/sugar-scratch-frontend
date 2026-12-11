import {
  useEffect,
  useRef,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { createMeshGlow, type MeshGlowApi } from "./meshGlow";
import "./mesh-glow.css";

type MeshGlowHostProps = {
  className?: string;
  /** When false, pause the 60 FPS loop (still mounted). */
  active?: boolean;
  children?: ReactNode;
} & Omit<HTMLAttributes<HTMLDivElement>, "className" | "children">;

/**
 * Positioned host for createMeshGlow — clips to border-radius, keeps content
 * above the transparent WebGL layer. Call destroy on unmount.
 */
export function MeshGlowHost({
  className,
  active = true,
  children,
  ...rest
}: MeshGlowHostProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<MeshGlowApi | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let api: MeshGlowApi | null = null;
    try {
      api = createMeshGlow(root);
      apiRef.current = api;
      if (!active) api.pause();
    } catch (err) {
      console.warn("MeshGlow:", err);
      apiRef.current = null;
    }
    return () => {
      api?.destroy();
      apiRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot bind
  }, []);

  useEffect(() => {
    const api = apiRef.current;
    if (!api) return;
    if (active) api.start();
    else api.pause();
  }, [active]);

  return (
    <div
      ref={rootRef}
      className={["mesh-glow-host", className].filter(Boolean).join(" ")}
      {...rest}
    >
      {children}
    </div>
  );
}
