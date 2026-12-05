// @ts-check
// Andockstellen zwischen Modulen, die sich sonst gegenseitig importieren müssten (Board, Anordnen, Teilen ↔ Figur).
// Das Modul hat keine Abhängigkeiten und ist deshalb immer zuerst fertig.
/** @type {{ source: ((id: string) => string | null) | null, fit: (() => Promise<boolean | null>) | null, figure: ((ctx: CanvasRenderingContext2D, scale: number) => void) | null }} */
export const hooks = { source: null, fit: null, figure: null };
