"use client"

import * as React from "react"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      className="toaster group"
      toastOptions={{
        classNames: {
          toast: "bg-slate-900 border border-slate-800 font-semibold shadow-2xl rounded-xl text-white flex items-center gap-3 p-4",
          title: "text-white font-bold text-sm",
          description: "text-slate-300 text-xs font-medium",
          actionButton: "!bg-amber-500 !text-slate-950 hover:!bg-amber-400 font-bold rounded-lg px-3 py-1.5 text-xs transition-colors shrink-0",
          cancelButton: "!bg-slate-800 !text-slate-300 hover:!bg-slate-700 font-bold rounded-lg px-3 py-1.5 text-xs transition-colors shrink-0",
          success: "!bg-emerald-600 !text-white !border-emerald-700",
          error: "!bg-red-600 !text-white !border-red-700",
          warning: "!bg-amber-500 !text-white !border-amber-600",
          info: "!bg-blue-600 !text-white !border-blue-700",
        },
      }}
      icons={{
        success: (
          <CircleCheckIcon className="size-5 shrink-0 text-white" />
        ),
        info: (
          <InfoIcon className="size-5 shrink-0 text-white" />
        ),
        warning: (
          <TriangleAlertIcon className="size-5 shrink-0 text-white" />
        ),
        error: (
          <OctagonXIcon className="size-5 shrink-0 text-white" />
        ),
        loading: (
          <Loader2Icon className="size-5 shrink-0 text-white animate-spin" />
        ),
      }}
      {...props}
    />
  )
}

export { Toaster }

