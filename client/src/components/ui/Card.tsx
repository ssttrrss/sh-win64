import { ReactNode, useRef, useCallback } from 'react';
import { cn } from '../../lib/utils';

interface CardProps {
  children: ReactNode;
  className?: string;
  variant?: 'default' | 'glass' | 'gradient' | 'metric';
  hover?: boolean;
  animate?: boolean;
  tilt?: boolean;
}

export function Card({ 
  children, 
  className, 
  variant = 'default', 
  hover = false, 
  animate = false,
  tilt = false
}: CardProps) {
  const baseClasses = "rounded-xl border shadow-sm transition-all duration-300";
  const ref = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const resetTimeoutRef = useRef<number | null>(null);

  const onMouseMove = useCallback((e: React.MouseEvent) => {
    if (!tilt || !ref.current) return;
    const el = ref.current;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width; // 0..1
    const py = (e.clientY - rect.top) / rect.height; // 0..1
    const rotY = (px - 0.5) * 12; // degrees
    const rotX = (0.5 - py) * 12;
    const shadowX = (px - 0.5) * 20;
    const shadowY = (py - 0.5) * 20;

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      el.style.transform = `perspective(800px) rotateX(${rotX}deg) rotateY(${rotY}deg) translateZ(0)`;
      el.style.boxShadow = `${-shadowX}px ${shadowY}px 30px rgba(0,0,0,0.15)`;
    });
  }, [tilt]);

  const onMouseLeave = useCallback(() => {
    if (!tilt || !ref.current) return;
    const el = ref.current;
    if (resetTimeoutRef.current) window.clearTimeout(resetTimeoutRef.current);
    resetTimeoutRef.current = window.setTimeout(() => {
      el.style.transform = '';
      el.style.boxShadow = '';
    }, 60);
  }, [tilt]);
  
  const variants = {
    default: "bg-card text-card-foreground",
    glass: "glass-card",
    gradient: "gradient-border",
    metric: "metric-card"
  };

  return (
    <div
      ref={ref}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      className={cn(
        baseClasses,
        variants[variant],
        hover && "hover:shadow-lg hover:-translate-y-1 cursor-pointer",
        animate && "animate-slide-up",
        tilt && "will-change-transform",
        className
      )}
    >
      {children}
    </div>
  );
}

interface CardHeaderProps {
  children: ReactNode;
  className?: string;
}

export function CardHeader({ children, className }: CardHeaderProps) {
  return (
    <div className={cn("p-6 pb-4", className)}>
      {children}
    </div>
  );
}

interface CardContentProps {
  children: ReactNode;
  className?: string;
}

export function CardContent({ children, className }: CardContentProps) {
  return (
    <div className={cn("p-6 pt-0", className)}>
      {children}
    </div>
  );
}

interface CardTitleProps {
  children: ReactNode;
  className?: string;
}

export function CardTitle({ children, className }: CardTitleProps) {
  return (
    <h3 className={cn("text-lg font-semibold leading-none tracking-tight", className)}>
      {children}
    </h3>
  );
}

interface CardDescriptionProps {
  children: ReactNode;
  className?: string;
}

export function CardDescription({ children, className }: CardDescriptionProps) {
  return (
    <p className={cn("text-sm text-muted-foreground mt-2", className)}>
      {children}
    </p>
  );
}
