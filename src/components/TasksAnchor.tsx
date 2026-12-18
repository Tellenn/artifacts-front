"use client";

import { useEffect } from "react";

/**
 * Monte avec la section Tâches : quand l'adresse demande `?section=taches`,
 * fait défiler la section en vue et donne le focus à son titre.
 */
export function TasksAnchor({ focusOnMount }: { focusOnMount: boolean }) {
  useEffect(() => {
    if (!focusOnMount) return;
    const section = document.getElementById("taches");
    const heading = document.getElementById("tasks-heading");
    section?.scrollIntoView({ block: "start" });
    heading?.focus({ preventScroll: true });
  }, [focusOnMount]);

  return null;
}
