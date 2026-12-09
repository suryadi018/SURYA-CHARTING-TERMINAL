import React from 'react';
import {
  DEFAULT_TRADINGVIEW_FIB_SLOTS,
  computeExtendedLineEndpoints,
  computePositionMetrics,
  computeRangeStats,
  getCircleRadiusPx,
} from '../lib/drawingUtils';
import { shouldDrawingFillInterceptPointer } from '../lib/chartInteraction';
import type {
  ChartAppearance,
  DrawingObject,
  DrawingPoint,
  DrawingToolType,
  Instrument,
  OHLCVBar,
} from '../types/terminal';

interface DrawingSvgRendererProps {
  drawing: DrawingObject;
  isSelected: boolean;
  isHovered: boolean;
  isPreview?: boolean;
  activeTool?: DrawingToolType;
  drawingsLocked?: boolean;
  inst: Instrument;
  bars: OHLCVBar[];
  canvasWidth: number;
  canvasHeight: number;
  chartAppearance: ChartAppearance;
  projectPoint: (pt: DrawingPoint) => { x: number; y: number } | null;
  projectPrice?: (price: number) => number | null;
  onBodyMouseDown: (drawing: DrawingObject, e: React.MouseEvent) => void;
  onBodyClick?: (drawing: DrawingObject, e: React.MouseEvent) => void;
  onHandleMouseDown: (drawing: DrawingObject, handleIndex: number, e: React.MouseEvent) => void;
  onDoubleClick: (drawing: DrawingObject, e: React.MouseEvent) => void;
}

function getDashArray(style?: 'solid' | 'dashed' | 'dotted'): string | undefined {
  if (style === 'dashed') return '6 4';
  if (style === 'dotted') return '2 3';
  return undefined;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(41, 98, 255, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function DrawingSvgRenderer({
  drawing,
  isSelected,
  isHovered,
  isPreview = false,
  activeTool = 'cursor',
  drawingsLocked = false,
  inst,
  bars,
  canvasWidth,
  canvasHeight,
  projectPoint,
  projectPrice,
  onBodyMouseDown,
  onBodyClick,
  onHandleMouseDown,
  onDoubleClick,
}: DrawingSvgRendererProps) {
  const previewOnly = isPreview || drawing.id === 'ghost-preview';
  const isShapeLocked = Boolean(drawing.locked || drawingsLocked);
  const peAll: 'none' | 'all' = previewOnly ? 'none' : 'all';
  const peStroke: 'none' | 'stroke' = previewOnly ? 'none' : 'stroke';
  const fillPe: 'none' | 'all' = shouldDrawingFillInterceptPointer(
    drawing.type,
    isSelected,
    isShapeLocked,
    activeTool,
    previewOnly
  )
    ? 'all'
    : 'none';
  const pts = drawing.points.map(projectPoint);
  const p0 = pts[0];
  const p1 = pts[1];
  if (!p0) return null;

  const strokeW = drawing.strokeWidth || (drawing.type === 'highlighter' ? 12 : 2);
  const dash = getDashArray(drawing.lineStyle);
  const fillHex = drawing.fillColor || drawing.color;
  const fillAlpha = drawing.fillOpacity ?? 0.16;

  const renderHandles = () => {
    if (previewOnly || (!isSelected && !isHovered)) return null;
    return pts.map((sp, idx) => {
      if (!sp) return null;
      return (
        <circle
          key={`handle-${idx}`}
          cx={sp.x}
          cy={sp.y}
          r={isSelected ? 6 : 4.5}
          fill="#0F172A"
          stroke={isSelected ? '#2962FF' : '#94A3B8'}
          strokeWidth={2}
          pointerEvents={peAll}
          className={drawing.locked ? 'cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'}
          onMouseDown={(e) => {
            e.stopPropagation();
            onHandleMouseDown(drawing, idx, e);
          }}
          onClick={(e) => e.stopPropagation()}
        />
      );
    });
  };

  const renderMidText = (x: number, y: number, fallback?: string) => {
    const label = drawing.text || fallback;
    if (!label) return null;
    return (
      <text
        x={x}
        y={y - 6}
        fill={drawing.textColor || drawing.color}
        fontSize={drawing.fontSize || 12}
        fontWeight={drawing.bold ? '700' : '500'}
        fontStyle={drawing.italic ? 'italic' : 'normal'}
        textAnchor={drawing.textAlign === 'left' ? 'start' : drawing.textAlign === 'right' ? 'end' : 'middle'}
        fontFamily="JetBrains Mono, sans-serif"
      >
        {label}
      </text>
    );
  };

  const wrapEvents = previewOnly
    ? { style: { pointerEvents: 'none' as const } }
    : {
        onMouseDown: (e: React.MouseEvent) => onBodyMouseDown(drawing, e),
        onClick: (e: React.MouseEvent) => {
          e.stopPropagation();
          onBodyClick?.(drawing, e);
        },
        onDoubleClick: (e: React.MouseEvent) => {
          e.stopPropagation();
          onDoubleClick(drawing, e);
        },
      };

  // Single-point Horizontal / Vertical / Cross / Horizontal Ray
  if (drawing.type === 'horizontal') {
    return (
      <g {...wrapEvents} className="cursor-pointer">
        <line x1={0} y1={p0.y} x2={canvasWidth} y2={p0.y} stroke="transparent" strokeWidth={14} pointerEvents={peStroke} />
        <line x1={0} y1={p0.y} x2={canvasWidth} y2={p0.y} stroke={drawing.color} strokeWidth={strokeW} strokeDasharray={dash} pointerEvents="none" />
        {drawing.showPriceLabels !== false && (
          <g transform={`translate(${Math.max(4, canvasWidth - 72)}, ${p0.y - 9})`} pointerEvents={peAll}>
            <rect width={68} height={18} rx={2} fill={drawing.color} />
            <text x={34} y={12.5} textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono">
              {drawing.points[0].price.toFixed(inst.decimals)}
            </text>
          </g>
        )}
        {drawing.text && renderMidText(canvasWidth * 0.45, p0.y)}
        {renderHandles()}
      </g>
    );
  }

  if (drawing.type === 'horizontal_ray') {
    return (
      <g {...wrapEvents} className="cursor-pointer">
        <line x1={p0.x} y1={p0.y} x2={canvasWidth} y2={p0.y} stroke="transparent" strokeWidth={14} pointerEvents={peStroke} />
        <line x1={p0.x} y1={p0.y} x2={canvasWidth} y2={p0.y} stroke={drawing.color} strokeWidth={strokeW} strokeDasharray={dash} pointerEvents="none" />
        {drawing.text && renderMidText(p0.x + 80, p0.y)}
        {renderHandles()}
      </g>
    );
  }

  if (drawing.type === 'vertical') {
    return (
      <g {...wrapEvents} className="cursor-pointer">
        <line x1={p0.x} y1={0} x2={p0.x} y2={canvasHeight} stroke="transparent" strokeWidth={14} pointerEvents={peStroke} />
        <line x1={p0.x} y1={0} x2={p0.x} y2={canvasHeight} stroke={drawing.color} strokeWidth={strokeW} strokeDasharray={dash} pointerEvents="none" />
        {drawing.text && renderMidText(p0.x + 8, 28)}
        {renderHandles()}
      </g>
    );
  }

  if (drawing.type === 'cross_line') {
    return (
      <g {...wrapEvents} className="cursor-pointer">
        <line x1={0} y1={p0.y} x2={canvasWidth} y2={p0.y} stroke="transparent" strokeWidth={14} pointerEvents={peStroke} />
        <line x1={p0.x} y1={0} x2={p0.x} y2={canvasHeight} stroke="transparent" strokeWidth={14} pointerEvents={peStroke} />
        <line x1={0} y1={p0.y} x2={canvasWidth} y2={p0.y} stroke={drawing.color} strokeWidth={strokeW} strokeDasharray={dash} pointerEvents="none" />
        <line x1={p0.x} y1={0} x2={p0.x} y2={canvasHeight} stroke={drawing.color} strokeWidth={strokeW} strokeDasharray={dash} pointerEvents="none" />
        {renderHandles()}
      </g>
    );
  }

  // Text, Callout, Price Label, Emoji
  if (drawing.type === 'text' || drawing.type === 'emoji') {
    const txt = drawing.text || (drawing.type === 'emoji' ? '★ Key Level' : 'Text Note');
    const hitW = Math.max(84, txt.length * 8.5 + 16);
    const hitH = (drawing.fontSize || 14) + 14;
    return (
      <g {...wrapEvents} className="cursor-move">
        <rect
          x={p0.x - 6}
          y={p0.y - (drawing.fontSize || 14) - 4}
          width={hitW}
          height={hitH}
          rx={3}
          fill={isSelected ? 'rgba(41,98,255,0.14)' : 'transparent'}
          stroke={isSelected ? '#2962FF' : 'none'}
          strokeDasharray="3 2"
          pointerEvents={peAll}
        />
        <text
          x={p0.x}
          y={p0.y}
          fill={drawing.textColor || drawing.color}
          fontSize={drawing.fontSize || 14}
          fontWeight={drawing.bold ? '700' : '600'}
          fontStyle={drawing.italic ? 'italic' : 'normal'}
          fontFamily="Inter, JetBrains Mono, sans-serif"
        >
          {txt}
        </text>
        {renderHandles()}
      </g>
    );
  }

  if (drawing.type === 'price_label') {
    const priceStr = drawing.points[0].price.toFixed(inst.decimals);
    return (
      <g {...wrapEvents} className="cursor-move">
        <path
          d={`M ${p0.x} ${p0.y} L ${p0.x + 10} ${p0.y - 11} L ${p0.x + 88} ${p0.y - 11} L ${p0.x + 88} ${p0.y + 11} L ${p0.x + 10} ${p0.y + 11} Z`}
          fill={drawing.color}
          stroke={isSelected ? '#FFFFFF' : 'none'}
          strokeWidth={1.2}
          pointerEvents={peAll}
        />
        <text x={p0.x + 14} y={p0.y + 3.5} fill="#FFFFFF" fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono">
          {priceStr}
        </text>
        {renderHandles()}
      </g>
    );
  }

  if (drawing.type === 'callout') {
    const box = p1 || { x: p0.x + 70, y: p0.y - 44 };
    const txt = drawing.text || 'Market Callout';
    const w = Math.max(96, txt.length * 7.5 + 18);
    return (
      <g {...wrapEvents} className="cursor-move">
        <line x1={p0.x} y1={p0.y} x2={box.x} y2={box.y} stroke="transparent" strokeWidth={14} pointerEvents={peStroke} />
        <line x1={p0.x} y1={p0.y} x2={box.x} y2={box.y} stroke={drawing.color} strokeWidth={1.5} />
        <rect
          x={box.x - w / 2}
          y={box.y - 16}
          width={w}
          height={28}
          rx={4}
          fill="#1E222D"
          stroke={drawing.color}
          strokeWidth={1.5}
          pointerEvents={peAll}
        />
        <text x={box.x} y={box.y + 2} textAnchor="middle" fill={drawing.textColor || '#F8FAFC'} fontSize="11.5" fontFamily="Inter, sans-serif">
          {txt}
        </text>
        {renderHandles()}
      </g>
    );
  }

  // Brush & Highlighter & Path
  if (drawing.type === 'brush' || drawing.type === 'highlighter' || drawing.type === 'path') {
    const valid = pts.filter((p): p is { x: number; y: number } => p !== null);
    if (valid.length < 2) return null;
    const ptsStr = valid.map((p) => `${p.x},${p.y}`).join(' ');
    return (
      <g {...wrapEvents} className="cursor-pointer">
        <polyline
          fill="none"
          stroke="transparent"
          strokeWidth={18}
          strokeLinecap="round"
          strokeLinejoin="round"
          points={ptsStr}
          pointerEvents={peStroke}
        />
        <polyline
          fill="none"
          stroke={drawing.color}
          strokeOpacity={drawing.type === 'highlighter' ? 0.35 : 0.95}
          strokeWidth={drawing.type === 'highlighter' ? 14 : strokeW}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={dash}
          points={ptsStr}
        />
        {renderHandles()}
      </g>
    );
  }

  // Long & Short Position
  if ((drawing.type === 'long_position' || drawing.type === 'short_position') && drawing.points.length >= 3) {
    const tp = pts[1];
    const sl = pts[2];
    if (!tp || !sl) return null;
    const isLong = drawing.type === 'long_position';
    const boxW = Math.max(24, Math.abs(tp.x - p0.x));
    const leftX = Math.min(p0.x, tp.x);
    const tpTop = Math.min(p0.y, tp.y);
    const tpH = Math.max(6, Math.abs(tp.y - p0.y));
    const slTop = Math.min(p0.y, sl.y);
    const slH = Math.max(6, Math.abs(sl.y - p0.y));

    const metrics = computePositionMetrics(
      drawing.type,
      drawing.points[0],
      drawing.points[1],
      drawing.points[2],
      drawing.riskAmount ?? 1000
    );

    return (
      <g {...wrapEvents} className={fillPe === 'all' ? 'cursor-move' : 'cursor-pointer'}>
        <rect
          x={leftX}
          y={tpTop}
          width={boxW}
          height={tpH}
          fill="rgba(8, 153, 129, 0.22)"
          stroke="#089981"
          strokeWidth={1}
          pointerEvents={fillPe}
        />
        <rect
          x={leftX}
          y={slTop}
          width={boxW}
          height={slH}
          fill="rgba(242, 54, 69, 0.22)"
          stroke="#F23645"
          strokeWidth={1}
          pointerEvents={fillPe}
        />
        <rect
          x={leftX}
          y={tpTop}
          width={boxW}
          height={tpH}
          fill="none"
          stroke="transparent"
          strokeWidth={10}
          pointerEvents={peStroke}
        />
        <rect
          x={leftX}
          y={slTop}
          width={boxW}
          height={slH}
          fill="none"
          stroke="transparent"
          strokeWidth={10}
          pointerEvents={peStroke}
        />
        <line x1={leftX} y1={p0.y} x2={leftX + boxW} y2={p0.y} stroke="transparent" strokeWidth={14} pointerEvents={peStroke} />
        <line x1={leftX} y1={p0.y} x2={leftX + boxW} y2={p0.y} stroke="#787B86" strokeWidth={1.2} pointerEvents="none" />

        <g transform={`translate(${leftX + boxW * 0.5 - 92}, ${isLong ? tpTop - 22 : tpTop + tpH + 4})`} pointerEvents={peAll}>
          <rect width={184} height={18} rx={3} fill="#089981" />
          <text x={92} y={12.5} textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="600" fontFamily="JetBrains Mono">
            Target: {metrics.tpDiff.toFixed(inst.decimals)} ({metrics.tpPct.toFixed(2)}%)
          </text>
        </g>

        <g transform={`translate(${leftX + boxW * 0.5 - 86}, ${p0.y - 11})`} pointerEvents={peAll}>
          <rect width={172} height={22} rx={3} fill="#434651" stroke="#64748B" strokeWidth={0.8} />
          <text x={86} y={14.5} textAnchor="middle" fill="#F8FAFC" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono">
            {isLong ? 'LONG' : 'SHORT'} · R:R {metrics.rr.toFixed(2)} · +${metrics.targetAmount.toFixed(0)}
          </text>
        </g>

        <g transform={`translate(${leftX + boxW * 0.5 - 88}, ${isLong ? slTop + slH + 4 : slTop - 22})`} pointerEvents={peAll}>
          <rect width={176} height={18} rx={3} fill="#F23645" />
          <text x={88} y={12.5} textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="600" fontFamily="JetBrains Mono">
            Stop: {metrics.slDiff.toFixed(inst.decimals)} ({metrics.slPct.toFixed(2)}%)
          </text>
        </g>

        {renderHandles()}
      </g>
    );
  }

  // Elliott Impulse (12345), Elliott ABC, XABCD Harmonic, Head & Shoulders
  if (
    drawing.type === 'xabcd' ||
    drawing.type === 'elliott_impulse' ||
    drawing.type === 'elliott_abc' ||
    drawing.type === 'head_shoulders'
  ) {
    const valid = pts.filter((p): p is { x: number; y: number } => p !== null);
    if (valid.length < 2) return null;
    const labels =
      drawing.type === 'xabcd'
        ? ['X', 'A', 'B', 'C', 'D']
        : drawing.type === 'elliott_impulse'
        ? ['0', '1', '2', '3', '4', '5']
        : drawing.type === 'elliott_abc'
        ? ['0', 'A', 'B', 'C']
        : ['LS', 'L', 'H', 'R', 'RS'];

    return (
      <g {...wrapEvents} className="cursor-pointer">
        {drawing.type === 'xabcd' && valid.length >= 3 && (
          <polygon
            points={`${valid[0].x},${valid[0].y} ${valid[1].x},${valid[1].y} ${valid[2].x},${valid[2].y}`}
            fill="rgba(41, 98, 255, 0.16)"
            pointerEvents={fillPe}
          />
        )}
        {drawing.type === 'xabcd' && valid.length >= 5 && (
          <polygon
            points={`${valid[2].x},${valid[2].y} ${valid[3].x},${valid[3].y} ${valid[4].x},${valid[4].y}`}
            fill="rgba(41, 98, 255, 0.16)"
            pointerEvents={fillPe}
          />
        )}
        <polyline
          fill="none"
          stroke="transparent"
          strokeWidth={16}
          points={valid.map((p) => `${p.x},${p.y}`).join(' ')}
          pointerEvents={peStroke}
        />
        <polyline
          fill="none"
          stroke={drawing.color}
          strokeWidth={strokeW}
          strokeDasharray={dash}
          points={valid.map((p) => `${p.x},${p.y}`).join(' ')}
        />
        {valid.map((p, idx) => (
          <g key={`lbl-${idx}`} transform={`translate(${p.x}, ${p.y - 14})`}>
            <rect x={-10} y={-8} width={20} height={16} rx={3} fill="#2962FF" />
            <text x={0} y={3.5} textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono">
              {labels[idx] || idx}
            </text>
          </g>
        ))}
        {renderHandles()}
      </g>
    );
  }

  if (!p1) return null;

  // Parallel Channel
  if (drawing.type === 'parallel_channel' && pts[2]) {
    const p2 = pts[2];
    const dy = p2.y - p1.y;
    const dx = p2.x - p1.x;
    const q0 = { x: p0.x + dx, y: p0.y + dy };
    const q1 = p2;
    const mid0 = { x: (p0.x + q0.x) / 2, y: (p0.y + q0.y) / 2 };
    const mid1 = { x: (p1.x + q1.x) / 2, y: (p1.y + q1.y) / 2 };
    return (
      <g {...wrapEvents} className={fillPe === 'all' ? 'cursor-move' : 'cursor-pointer'}>
        <polygon
          points={`${p0.x},${p0.y} ${p1.x},${p1.y} ${q1.x},${q1.y} ${q0.x},${q0.y}`}
          fill={hexToRgba(fillHex, fillAlpha)}
          pointerEvents={fillPe}
        />
        <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke="transparent" strokeWidth={14} pointerEvents={peStroke} />
        <line x1={q0.x} y1={q0.y} x2={q1.x} y2={q1.y} stroke="transparent" strokeWidth={14} pointerEvents={peStroke} />
        <line x1={mid0.x} y1={mid0.y} x2={mid1.x} y2={mid1.y} stroke="transparent" strokeWidth={12} pointerEvents={peStroke} />
        <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke={drawing.color} strokeWidth={strokeW} pointerEvents="none" />
        <line x1={q0.x} y1={q0.y} x2={q1.x} y2={q1.y} stroke={drawing.color} strokeWidth={strokeW} pointerEvents="none" />
        <line x1={mid0.x} y1={mid0.y} x2={mid1.x} y2={mid1.y} stroke={drawing.color} strokeWidth={1} strokeDasharray="4 4" pointerEvents="none" />
        {renderHandles()}
      </g>
    );
  }

  // Pitchfork (Andrew's Pitchfork: 3 points)
  if (drawing.type === 'pitchfork' && pts[2]) {
    const p2 = pts[2];
    const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
    const med = computeExtendedLineEndpoints(p0, mid, canvasWidth, canvasHeight, false, true);
    const dx = med.b.x - med.a.x;
    const dy = med.b.y - med.a.y;
    return (
      <g {...wrapEvents} className="cursor-pointer">
        <line x1={p0.x} y1={p0.y} x2={med.b.x} y2={med.b.y} stroke="transparent" strokeWidth={14} pointerEvents={peStroke} />
        <line x1={p1.x} y1={p1.y} x2={p1.x + dx} y2={p1.y + dy} stroke="transparent" strokeWidth={14} pointerEvents={peStroke} />
        <line x1={p2.x} y1={p2.y} x2={p2.x + dx} y2={p2.y + dy} stroke="transparent" strokeWidth={14} pointerEvents={peStroke} />
        <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={drawing.color} strokeWidth={1} strokeDasharray="3 3" pointerEvents="none" />
        <line x1={p0.x} y1={p0.y} x2={med.b.x} y2={med.b.y} stroke={drawing.color} strokeWidth={strokeW} pointerEvents="none" />
        <line x1={p1.x} y1={p1.y} x2={p1.x + dx} y2={p1.y + dy} stroke={drawing.color} strokeWidth={1.3} pointerEvents="none" />
        <line x1={p2.x} y1={p2.y} x2={p2.x + dx} y2={p2.y + dy} stroke={drawing.color} strokeWidth={1.3} pointerEvents="none" />
        {renderHandles()}
      </g>
    );
  }

  // Triangle (3 points)
  if (drawing.type === 'triangle' && pts[2]) {
    const p2 = pts[2];
    return (
      <g {...wrapEvents} className={fillPe === 'all' ? 'cursor-move' : 'cursor-pointer'}>
        <polygon
          points={`${p0.x},${p0.y} ${p1.x},${p1.y} ${p2.x},${p2.y}`}
          fill={hexToRgba(fillHex, fillAlpha)}
          stroke={drawing.color}
          strokeWidth={strokeW}
          strokeDasharray={dash}
          pointerEvents={fillPe}
        />
        <polygon
          points={`${p0.x},${p0.y} ${p1.x},${p1.y} ${p2.x},${p2.y}`}
          fill="none"
          stroke="transparent"
          strokeWidth={14}
          pointerEvents={peStroke}
        />
        {renderHandles()}
      </g>
    );
  }

  // Fibonacci Retracement & Fib Extension (24 customizable TradingView slots, Extend, Use one color, Background opacity!)
  if (drawing.type === 'fibonacci' || drawing.type === 'fib_extension') {
    const baseLeft = Math.min(p0.x, p1.x);
    const baseRight = Math.max(p0.x, p1.x);
    const left = drawing.extendLeft ? 0 : baseLeft;
    const right = drawing.extendRight ? canvasWidth : Math.max(baseLeft + 24, baseRight);

    const price0 = drawing.points[0].price;
    const price1 = drawing.points[1].price;
    const p2 = pts[2];
    const basePrice = drawing.type === 'fib_extension' && drawing.points[2] ? drawing.points[2].price : price0;
    const baseY = drawing.type === 'fib_extension' && p2 ? p2.y : p0.y;
    const diffP = price1 - price0;
    const diffY = p1.y - p0.y;

    const configuredSlots =
      drawing.fibConfigs && drawing.fibConfigs.length > 0
        ? drawing.fibConfigs
        : DEFAULT_TRADINGVIEW_FIB_SLOTS;

    const activeLevels = configuredSlots
      .filter((lvl) => lvl.enabled && Number.isFinite(lvl.ratio))
      .slice()
      .sort((a, b) => a.ratio - b.ratio);

    const trendLineVisible = drawing.fibTrendLineVisible !== false;
    const trendLineColor = drawing.fibTrendLineColor || '#787B86';
    const trendLineDash = getDashArray(drawing.fibTrendLineStyle ?? 'dashed');
    const levelStrokeW = drawing.strokeWidth || 1.2;
    const levelDash = getDashArray(drawing.lineStyle ?? 'solid');
    const showBackground = drawing.fibShowBackground !== false;
    const bgAlpha = drawing.fibBgOpacity ?? 0.12;
    const oneColor = drawing.fibOneColor || null;

    const computeLevelPrice = (ratio: number) =>
      drawing.type === 'fib_extension' ? basePrice + diffP * ratio : price1 - diffP * ratio;

    const computeY = (ratio: number) => {
      if (projectPrice) {
        const mapped = projectPrice(computeLevelPrice(ratio));
        if (mapped !== null && Number.isFinite(mapped)) return mapped;
      }
      return drawing.type === 'fib_extension' ? baseY + diffY * ratio : p1.y - diffY * ratio;
    };

    const allY = activeLevels.map((l) => computeY(l.ratio));
    const minY = Math.min(p0.y, p1.y, ...(allY.length ? allY : [p0.y]));
    const maxY = Math.max(p0.y, p1.y, ...(allY.length ? allY : [p1.y]));
    const stickLabelInside = Boolean(drawing.extendLeft || left < 88);

    return (
      <g {...wrapEvents} className="cursor-pointer">
        {/* Eraser catch area only; in cursor mode bands pass directly through so zoom/pan stay smooth! */}
        {activeTool === 'eraser' && !previewOnly && (
          <rect
            x={Math.min(left, right) - 6}
            y={minY - 8}
            width={Math.max(32, Math.abs(right - left) + 12)}
            height={Math.max(24, maxY - minY + 16)}
            fill="transparent"
            pointerEvents="all"
          />
        )}

        {trendLineVisible && (
          <>
            <line
              x1={p0.x}
              y1={p0.y}
              x2={p1.x}
              y2={p1.y}
              stroke="transparent"
              strokeWidth={14}
              pointerEvents={peStroke}
            />
            <line
              x1={p0.x}
              y1={p0.y}
              x2={p1.x}
              y2={p1.y}
              stroke={trendLineColor}
              strokeWidth={1.1}
              strokeDasharray={trendLineDash}
              pointerEvents="none"
            />
          </>
        )}

        {activeLevels.map((lvl, idx) => {
          const y = computeY(lvl.ratio);
          const levelPrice = computeLevelPrice(lvl.ratio);
          const nextLvl = activeLevels[idx + 1];
          const nextY = nextLvl ? computeY(nextLvl.ratio) : y;
          const lvlColor = oneColor || lvl.color;

          return (
            <g key={`${idx}-${lvl.ratio}`}>
              {showBackground && nextLvl && bgAlpha > 0 && (
                <rect
                  x={left}
                  y={Math.min(y, nextY)}
                  width={Math.max(10, right - left)}
                  height={Math.abs(nextY - y)}
                  fill={hexToRgba(lvlColor, bgAlpha)}
                  pointerEvents="none"
                />
              )}
              <line x1={left} y1={y} x2={right} y2={y} stroke="transparent" strokeWidth={12} pointerEvents={peStroke} />
              <line
                x1={left}
                y1={y}
                x2={right}
                y2={y}
                stroke={lvlColor}
                strokeWidth={levelStrokeW}
                strokeDasharray={levelDash}
                pointerEvents="none"
              />
              {drawing.showPriceLabels !== false && (
                <text
                  x={stickLabelInside ? Math.max(8, left + 4) : left - 6}
                  y={stickLabelInside ? y - 4 : y + 3}
                  textAnchor={stickLabelInside ? 'start' : 'end'}
                  fill={lvlColor}
                  fontSize="10"
                  fontWeight="600"
                  fontFamily="JetBrains Mono"
                  pointerEvents={peAll}
                >
                  {lvl.ratio} ({levelPrice.toFixed(inst.decimals)})
                </text>
              )}
            </g>
          );
        })}
        {renderHandles()}
      </g>
    );
  }

  // Fib Time Zone
  if (drawing.type === 'fib_timezone') {
    const seq = [0, 1, 2, 3, 5, 8, 13, 21, 34];
    const dx = p1.x - p0.x || 20;
    return (
      <g {...wrapEvents} className="cursor-pointer">
        {seq.map((f) => {
          const x = p0.x + dx * f;
          if (x < 0 || x > canvasWidth) return null;
          return (
            <g key={f}>
              <line x1={x} y1={0} x2={x} y2={canvasHeight} stroke="transparent" strokeWidth={12} pointerEvents={peStroke} />
              <line x1={x} y1={0} x2={x} y2={canvasHeight} stroke={drawing.color} strokeWidth={1} strokeDasharray="3 3" pointerEvents="none" />
              <text x={x + 4} y={24} fill={drawing.color} fontSize="10" fontFamily="JetBrains Mono" pointerEvents={peAll}>
                {f}
              </text>
            </g>
          );
        })}
        {renderHandles()}
      </g>
    );
  }

  // Rectangle
  if (drawing.type === 'rectangle') {
    const x = Math.min(p0.x, p1.x);
    const y = Math.min(p0.y, p1.y);
    const w = Math.max(4, Math.abs(p1.x - p0.x));
    const h = Math.max(4, Math.abs(p1.y - p0.y));
    return (
      <g {...wrapEvents} className={fillPe === 'all' ? 'cursor-move' : 'cursor-pointer'}>
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          fill={hexToRgba(fillHex, fillAlpha)}
          stroke={drawing.color}
          strokeWidth={strokeW}
          strokeDasharray={dash}
          pointerEvents={fillPe}
        />
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          fill="none"
          stroke="transparent"
          strokeWidth={14}
          pointerEvents={peStroke}
        />
        {drawing.text && (
          <g pointerEvents={peAll}>{renderMidText(x + w / 2, y + h / 2 + 4)}</g>
        )}
        {renderHandles()}
      </g>
    );
  }

  // Circle & Ellipse
  if (drawing.type === 'circle' || drawing.type === 'ellipse') {
    const rx = drawing.type === 'circle' ? getCircleRadiusPx(p0, p1) : Math.max(6, Math.abs(p1.x - p0.x));
    const ry = drawing.type === 'circle' ? rx : Math.max(6, Math.abs(p1.y - p0.y));
    return (
      <g {...wrapEvents} className={fillPe === 'all' ? 'cursor-move' : 'cursor-pointer'}>
        <ellipse
          cx={p0.x}
          cy={p0.y}
          rx={rx}
          ry={ry}
          fill={hexToRgba(fillHex, fillAlpha)}
          stroke={drawing.color}
          strokeWidth={strokeW}
          strokeDasharray={dash}
          pointerEvents={fillPe}
        />
        <ellipse
          cx={p0.x}
          cy={p0.y}
          rx={rx}
          ry={ry}
          fill="none"
          stroke="transparent"
          strokeWidth={14}
          pointerEvents={peStroke}
        />
        {renderHandles()}
      </g>
    );
  }

  // Price Range, Date Range, Date & Price Range, Measure (Ruler)
  if (
    drawing.type === 'price_range' ||
    drawing.type === 'date_range' ||
    drawing.type === 'date_price_range' ||
    drawing.type === 'measure'
  ) {
    const x = Math.min(p0.x, p1.x);
    const y = Math.min(p0.y, p1.y);
    const w = Math.max(12, Math.abs(p1.x - p0.x));
    const h = Math.max(12, Math.abs(p1.y - p0.y));
    const stats = computeRangeStats(drawing.points[0], drawing.points[1], bars, p0, p1);
    const up = stats.priceDiff >= 0;
    const accent = drawing.type === 'measure' ? (up ? '#2962FF' : '#F23645') : drawing.color;

    return (
      <g {...wrapEvents} className="cursor-pointer">
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          fill={hexToRgba(accent, 0.16)}
          stroke={accent}
          strokeWidth={1.2}
          pointerEvents={fillPe}
        />
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          fill="none"
          stroke="transparent"
          strokeWidth={14}
          pointerEvents={peStroke}
        />
        <line x1={x + w / 2} y1={p0.y} x2={x + w / 2} y2={p1.y} stroke={accent} strokeWidth={1.2} pointerEvents="none" />
        <line x1={p0.x} y1={y + h / 2} x2={p1.x} y2={y + h / 2} stroke={accent} strokeWidth={1.2} pointerEvents="none" />

        <g transform={`translate(${x + w / 2 - 96}, ${up ? Math.max(6, y - 42) : Math.min(canvasHeight - 44, y + h + 6)})`} pointerEvents={peAll}>
          <rect width={192} height={36} rx={4} fill={accent} />
          <text x={96} y={14} textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono">
            {stats.priceDiff >= 0 ? '+' : ''}
            {stats.priceDiff.toFixed(inst.decimals)} ({stats.pctChange >= 0 ? '+' : ''}
            {stats.pctChange.toFixed(2)}%)
          </text>
          <text x={96} y={29} textAnchor="middle" fill="#E2E8F0" fontSize="10" fontFamily="JetBrains Mono">
            {stats.barCount} bars, {stats.durationLabel}
          </text>
        </g>

        {renderHandles()}
      </g>
    );
  }

  // Arrow
  if (drawing.type === 'arrow') {
    const angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    const headLen = 12;
    const a1 = { x: p1.x - headLen * Math.cos(angle - Math.PI / 6), y: p1.y - headLen * Math.sin(angle - Math.PI / 6) };
    const a2 = { x: p1.x - headLen * Math.cos(angle + Math.PI / 6), y: p1.y - headLen * Math.sin(angle + Math.PI / 6) };
    return (
      <g {...wrapEvents} className="cursor-pointer">
        <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke="transparent" strokeWidth={14} pointerEvents={peStroke} />
        <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke={drawing.color} strokeWidth={strokeW} strokeDasharray={dash} pointerEvents="none" />
        <polygon points={`${p1.x},${p1.y} ${a1.x},${a1.y} ${a2.x},${a2.y}`} fill={drawing.color} pointerEvents={peAll} />
        {renderHandles()}
      </g>
    );
  }

  // Trendline, Ray, Info Line, Extended Line, Trend Angle
  const extLeft = Boolean(drawing.extendLeft || drawing.type === 'extended_line');
  const extRight = Boolean(drawing.extendRight || drawing.type === 'ray' || drawing.type === 'extended_line');
  const { a, b } = computeExtendedLineEndpoints(p0, p1, canvasWidth, canvasHeight, extLeft, extRight);
  const stats = computeRangeStats(drawing.points[0], drawing.points[1], bars, p0, p1);
  const midX = (p0.x + p1.x) / 2;
  const midY = (p0.y + p1.y) / 2;

  return (
    <g {...wrapEvents} className="cursor-pointer">
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={16} pointerEvents={peStroke} />
      <line
        x1={a.x}
        y1={a.y}
        x2={b.x}
        y2={b.y}
        stroke={drawing.color}
        strokeWidth={strokeW}
        strokeDasharray={dash}
        pointerEvents="none"
      />

      {drawing.type === 'trend_angle' && (
        <g>
          <line x1={p0.x} y1={p0.y} x2={p0.x + 80} y2={p0.y} stroke={drawing.color} strokeWidth={1} strokeDasharray="3 3" />
          <text x={p0.x + 42} y={p0.y - 8} fill={drawing.color} fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono">
            {stats.angleDeg.toFixed(1)}°
          </text>
        </g>
      )}

      {drawing.type === 'info_line' && drawing.showStats !== false && (
        <g transform={`translate(${midX - 78}, ${midY - 40})`}>
          <rect width={156} height={34} rx={4} fill="#1E222D" stroke={drawing.color} strokeWidth={1} />
          <text x={78} y={14} textAnchor="middle" fill="#F8FAFC" fontSize="10" fontWeight="600" fontFamily="JetBrains Mono">
            {stats.priceDiff >= 0 ? '+' : ''}
            {stats.priceDiff.toFixed(inst.decimals)} ({stats.pctChange.toFixed(2)}%)
          </text>
          <text x={78} y={28} textAnchor="middle" fill="#94A3B8" fontSize="9.5" fontFamily="JetBrains Mono">
            {stats.barCount} bars · {stats.angleDeg.toFixed(1)}°
          </text>
        </g>
      )}

      {drawing.showMiddlePoint && (
        <circle cx={midX} cy={midY} r={3.5} fill="#0F172A" stroke={drawing.color} strokeWidth={1.5} />
      )}

      {drawing.text && renderMidText(midX, midY)}

      {renderHandles()}
    </g>
  );
}
