"use client"

import * as React from "react"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      toastOptions={{
        classNames: {
          toast: "font-semibold shadow-xl border-0 rounded-xl text-white flex items-center gap-3 p-4",
          title: "text-white font-bold text-sm",
          description: "text-white/90 text-xs",
          actionButton: "bg-white/20 text-white hover:bg-white/30 font-bold rounded-lg px-3 py-1.5 text-xs",
          cancelButton: "bg-white/20 text-white hover:bg-white/30 font-bold rounded-lg px-3 py-1.5 text-xs",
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

