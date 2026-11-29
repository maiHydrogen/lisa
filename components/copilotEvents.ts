// Any button can open the copilot panel without sharing React state with it.
export const OPEN_COPILOT = "lisa:open";

export const openCopilot = () => window.dispatchEvent(new Event(OPEN_COPILOT));
