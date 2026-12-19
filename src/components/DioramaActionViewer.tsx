import React from 'react';
import { ActionPresetId } from '../sim/dioramaRegistry';
import { DioramaPreviewShell } from './DioramaPreviewShell';

export interface DioramaActionViewerProps {
  onClose?: () => void;
  initialPreset?: ActionPresetId;
}

export const DioramaActionViewer: React.FC<DioramaActionViewerProps> = ({
  onClose,
  initialPreset,
}) => (
  <DioramaPreviewShell
    initialTab="action"
    initialPreset={initialPreset}
    onClose={onClose}
  />
);

export default DioramaActionViewer;
