"use client";

import { useEffect } from "react";
import { connectReportStream, disconnectReportStream } from "@/lib/report-stream";

/** Monte le flux SSE du backend (snapshots personnages) pour toute l'app. */
export function ReportStreamBoot() {
  useEffect(() => {
    connectReportStream();
    return () => disconnectReportStream();
  }, []);

  return null;
}
