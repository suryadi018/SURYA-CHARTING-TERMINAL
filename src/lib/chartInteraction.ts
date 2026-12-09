import type { DrawingToolType } from '../types/terminal';

/**
 * Determines whether a filled/shaded interior of a drawing (Rectangle, Circle,
 * Channel, Long/Short Position, Range, XABCD) should intercept pointer clicks/drags,
 * or pass straight through to the underlying chart canvas so users can pan & zoom smoothly.
 *
 * TradingView behavior:
 * - Eraser tool always allows clicking anywhere on the shape.
 * - Fibonacci zones NEVER block panning inside their shaded bands (lines/labels/handles stay interactive).
 * - Unselected area shapes let interior drags pan the chart; border strokes, labels, and handles remain clickable.
 * - Selected (and unlocked) area shapes allow dragging by their interior to reposition.
 */
export function shouldDrawingFillInterceptPointer(
  drawingType: DrawingToolType,
  isSelected: boolean,
  isLocked: boolean,
  activeTool: DrawingToolType,
  isPreview = false
): boolean {
  if (isPreview) return false;
  if (activeTool === 'eraser') return true;
  if (drawingType === 'fibonacci' || drawingType === 'fib_extension') return false;
  if (activeTool !== 'cursor') return false;
  if (isLocked) return false;
  return isSelected;
}

/**
 * Determines whether a wheel event on the chart viewport should be forwarded
 * to the underlying Lightweight-Charts canvas container.
 */
export function shouldForwardWheelEvent(
  targetInsideChartContainer: boolean,
  isInteractiveFormControl = false
): boolean {
  if (targetInsideChartContainer) return false;
  if (isInteractiveFormControl) return false;
  return true;
}

/**
 * Picks the target <canvas> (or fallback element) inside a Lightweight-Charts
 * container at the given screen coordinates using an elementsFromPoint stack.
 */
export function pickUnderlyingChartTarget(
  elementsAtPoint: readonly Element[],
  chartContainer: HTMLElement | null
): HTMLElement | null {
  if (!chartContainer) return null;
  for (const el of elementsAtPoint) {
    if (el instanceof HTMLElement && chartContainer.contains(el) && el.tagName === 'CANVAS') {
      return el;
    }
  }
  const fallbackCanvas = chartContainer.querySelector('canvas');
  if (fallbackCanvas instanceof HTMLElement) return fallbackCanvas;
  if (chartContainer.firstElementChild instanceof HTMLElement) {
    return chartContainer.firstElementChild;
  }
  return chartContainer;
}

export interface WheelEventFields {
  clientX: number;
  clientY: number;
  screenX: number;
  screenY: number;
  deltaX: number;
  deltaY: number;
  deltaZ: number;
  deltaMode: number;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  metaKey: boolean;
}

export function buildForwardedWheelInit(src: WheelEventFields): WheelEventInit {
  return {
    bubbles: true,
    cancelable: true,
    clientX: src.clientX,
    clientY: src.clientY,
    screenX: src.screenX,
    screenY: src.screenY,
    deltaX: src.deltaX,
    deltaY: src.deltaY,
    deltaZ: src.deltaZ,
    deltaMode: src.deltaMode,
    ctrlKey: src.ctrlKey,
    shiftKey: src.shiftKey,
    altKey: src.altKey,
    metaKey: src.metaKey,
  };
}
