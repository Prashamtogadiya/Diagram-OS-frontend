/**
 * Split auth layout: gradient hero panel + form card.
 */
import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { PenTool } from 'lucide-react';

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Hero */}
      <div className="relative hidden overflow-hidden bg-[oklch(0.17_0.03_270)] lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,oklch(0.4_0.18_280/.5),transparent_55%),radial-gradient(ellipse_at_bottom_right,oklch(0.45_0.2_220/.4),transparent_55%)]" />
        <div className="relative flex h-full flex-col justify-between p-10 text-white">
          <div className="flex items-center gap-2 text-lg font-bold">
            <span className="flex size-8 items-center justify-center rounded-lg bg-white/10 backdrop-blur">
              <PenTool className="size-4" />
            </span>
            DiagramOS
          </div>
          <div className="space-y-4">
            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="max-w-md text-4xl font-bold leading-tight tracking-tight"
            >
              The engineering workspace for system design.
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="max-w-md text-white/60"
            >
              Architecture diagrams, database schemas, flowcharts and realtime
              collaboration — in one infinite canvas.
            </motion.p>
          </div>
          <p className="text-xs text-white/40">© {new Date().getFullYear()} DiagramOS</p>
        </div>
      </div>

      {/* Form */}
      <div className="flex items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="w-full max-w-sm space-y-6"
        >
          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          </div>
          {children}
        </motion.div>
      </div>
    </div>
  );
}
