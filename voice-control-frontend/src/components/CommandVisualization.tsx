/**
 * Minimalist command visualization component.
 * Shows subtle visual feedback when commands are executed.
 */

import { useEffect, useState } from 'react';
import type { ParsedIntent } from '../types';
import { ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Zap, Lightbulb, AlertTriangle, Power } from 'lucide-react';
import { cn } from '../lib/utils';

interface CommandVisualizationProps {
  command: ParsedIntent | null;
  isActive: boolean;
}

export default function CommandVisualization({ command, isActive }: CommandVisualizationProps) {
  const [show, setShow] = useState(false);
  const [animationKey, setAnimationKey] = useState(0);

  useEffect(() => {
    if (command && command.success && isActive) {
      setShow(true);
      setAnimationKey(prev => prev + 1);
      
      // Auto-hide after 2 seconds
      const timer = setTimeout(() => {
        setShow(false);
      }, 2000);
      
      return () => clearTimeout(timer);
    } else {
      setShow(false);
    }
  }, [command, isActive]);

  if (!show || !command || !command.intent) {
    return null;
  }

  const getVisualization = () => {
    switch (command.intent) {
      case 'steer':
        const direction = command.parameters?.direction;
        if (direction === 'left') {
          return {
            icon: ArrowLeft,
            text: 'Turning Left',
            color: 'text-blue-600',
            bgColor: 'bg-blue-50',
            borderColor: 'border-blue-200',
            animation: 'animate-pulse',
          };
        } else if (direction === 'right') {
          return {
            icon: ArrowRight,
            text: 'Turning Right',
            color: 'text-blue-600',
            bgColor: 'bg-blue-50',
            borderColor: 'border-blue-200',
            animation: 'animate-pulse',
          };
        } else {
          return {
            icon: ArrowUp,
            text: 'Going Straight',
            color: 'text-gray-600',
            bgColor: 'bg-gray-50',
            borderColor: 'border-gray-200',
            animation: '',
          };
        }
      
      case 'throttle':
        return {
          icon: ArrowUp,
          text: 'Accelerating',
          color: 'text-green-600',
          bgColor: 'bg-green-50',
          borderColor: 'border-green-200',
          animation: 'animate-pulse',
        };
      
      case 'brake':
        return {
          icon: ArrowDown,
          text: 'Braking',
          color: 'text-amber-600',
          bgColor: 'bg-amber-50',
          borderColor: 'border-amber-200',
          animation: 'animate-pulse',
        };
      
      case 'lights':
        const state = command.parameters?.state;
        if (state === 'on' || state === 'high_beam') {
          return {
            icon: Lightbulb,
            text: state === 'high_beam' ? 'High Beam On' : 'Lights On',
            color: 'text-amber-600',
            bgColor: 'bg-amber-50',
            borderColor: 'border-amber-200',
            animation: 'animate-pulse',
          };
        } else {
          return {
            icon: Lightbulb,
            text: 'Lights Off',
            color: 'text-gray-600',
            bgColor: 'bg-gray-50',
            borderColor: 'border-gray-200',
            animation: '',
          };
        }
      
      case 'horn':
        return {
          icon: Zap,
          text: 'Horn',
          color: 'text-blue-600',
          bgColor: 'bg-blue-50',
          borderColor: 'border-blue-200',
          animation: 'animate-pulse',
        };
      
      case 'emergency':
        return {
          icon: Power,
          text: 'Emergency Stop',
          color: 'text-red-600',
          bgColor: 'bg-red-50',
          borderColor: 'border-red-200',
          animation: 'animate-pulse',
        };
      
      default:
        return null;
    }
  };

  const viz = getVisualization();
  if (!viz) return null;

  const Icon = viz.icon;

  return (
    <div
      key={animationKey}
      className={cn(
        'fixed bottom-6 right-6 z-50',
        'flex items-center gap-3',
        'px-4 py-3 rounded-lg border',
        'shadow-lg',
        'transition-all duration-300 ease-out',
        viz.bgColor,
        viz.borderColor,
        show ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none'
      )}
    >
      <Icon className={cn('w-5 h-5', viz.color, viz.animation)} />
      <span className={cn('text-sm font-medium', viz.color)}>
        {viz.text}
      </span>
    </div>
  );
}

