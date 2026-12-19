import React from 'react';
import { WorldBackdropType, WorldTerrainType } from '../sim/dioramaWorldAssets';
import { DioramaPreviewShell } from './DioramaPreviewShell';

export interface DioramaWorldAssetsViewerProps {
  onClose?: () => void;
  initialTerrain?: WorldTerrainType;
  initialBackdrop?: WorldBackdropType;
}

export const DioramaWorldAssetsViewer: React.FC<DioramaWorldAssetsViewerProps> = ({
  onClose,
}) => (
  <DioramaPreviewShell
    initialTab="world"
    onClose={onClose}
  />
);

export default DioramaWorldAssetsViewer;
