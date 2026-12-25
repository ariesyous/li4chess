import { useLayoutEffect, useRef } from "react";
import type { MouseEvent, PointerEvent } from "react";
import type { BoardProps } from "./Board.js";

const DRAG_THRESHOLD_PX = 5;

interface Press {
  id: number;
  from: number;
  source: HTMLButtonElement;
  x: number;
  y: number;
  dragging: boolean;
  target: HTMLButtonElement | null;
}

// Pointer capture keeps events on the source. Hit-test the rendered buttons so
// rotations, resized boards and the missing corners need no extra geometry.
function squareAt(board: HTMLElement, element: Element | null) {
  const button = element?.closest<HTMLButtonElement>("button[data-square]");
  return button?.parentElement === board ? button : null;
}

function moved(press: Press, event: PointerEvent) {
  return press.dragging || Math.hypot(event.clientX - press.x, event.clientY - press.y) >= DRAG_THRESHOLD_PX;
}

export function usePieceDrag({ movableSquares, selectedSquare, legalTargets, onSquareClick, onClearSelection, bottomColor }: BoardProps) {
  const active = useRef<Press | null>(null);
  const skipClick = useRef(false);

  function finish() {
    const press = active.current;
    if (!press) return;
    active.current = null;
    if (press.source.hasPointerCapture(press.id)) press.source.releasePointerCapture(press.id);
    if (!press.dragging) return;
    press.target?.removeAttribute("data-drop-target");
    press.source.removeAttribute("data-dragging");
    press.source.style.removeProperty("--piece-x");
    press.source.style.removeProperty("--piece-y");
    press.source.style.removeProperty("--piece-size");
  }

  function cancel() {
    if (!active.current) return;
    skipClick.current = true;
    finish();
    onClearSelection?.();
  }

  useLayoutEffect(() => {
    const press = active.current;
    if (press && (press.from !== selectedSquare || !movableSquares?.has(press.from))) {
      skipClick.current = true;
      finish();
    }
  }, [selectedSquare, movableSquares]);

  useLayoutEffect(() => {
    window.addEventListener("blur", cancel);
    return () => window.removeEventListener("blur", cancel);
  }, [onClearSelection]);

  useLayoutEffect(() => finish, [bottomColor]);

  function destination(event: PointerEvent<HTMLDivElement>) {
    const target = squareAt(event.currentTarget, document.elementFromPoint(event.clientX, event.clientY));
    return target && legalTargets?.has(Number(target.dataset.square)) ? target : null;
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || active.current) return;
    skipClick.current = false;
    const source = squareAt(event.currentTarget, event.target as Element);
    if (!source || !onSquareClick) return;
    const from = Number(source.dataset.square);
    // A friendly piece can also be a conditional recapture target. Let
    // the click complete that premove instead of starting a second drag.
    if (!movableSquares?.has(from) || legalTargets?.has(from)) return;
    source.setPointerCapture(event.pointerId);
    active.current = { id: event.pointerId, from, source, x: event.clientX, y: event.clientY, dragging: false, target: null };
    // Show the normal selection immediately. A second tap on a selected
    // piece still goes through the existing click handler to deselect it.
    if (selectedSquare !== from) {
      skipClick.current = true;
      onSquareClick(from);
    }
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const press = active.current;
    if (press?.id !== event.pointerId || !moved(press, event)) return;
    const target = destination(event);
    if (!press.dragging) {
      press.dragging = true;
      skipClick.current = true;
      const size = press.source.getBoundingClientRect().width;
      press.source.style.setProperty("--piece-size", `${size}px`);
      press.source.dataset.dragging = event.pointerType;
    }
    // Keep pointer motion off React's render path for the 160 board squares.
    press.source.style.setProperty("--piece-x", `${event.clientX}px`);
    press.source.style.setProperty("--piece-y", `${event.clientY}px`);
    if (target !== press.target) {
      press.target?.removeAttribute("data-drop-target");
      target?.setAttribute("data-drop-target", "");
      press.target = target;
    }
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const press = active.current;
    if (press?.id !== event.pointerId) return;
    finish();
    if (!moved(press, event)) return;
    skipClick.current = true;
    const target = destination(event);
    if (target && selectedSquare === press.from) onSquareClick?.(Number(target.dataset.square));
    else onClearSelection?.();
  }

  function onPointerCancel(event: PointerEvent<HTMLDivElement>) {
    if (active.current?.id === event.pointerId) cancel();
  }

  function onClickCapture(event: MouseEvent<HTMLDivElement>) {
    // A captured pointer can still emit a click at the source after a drop.
    // Keyboard and assistive activations have no click count.
    if (event.detail && skipClick.current) event.stopPropagation();
  }

  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onLostPointerCapture: onPointerCancel, onClickCapture };
}
