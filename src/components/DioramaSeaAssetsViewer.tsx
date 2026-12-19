import React from 'react';
import { CamoPresetId } from '../sim/dioramaSeaAssets';
import { DioramaPreviewShell } from './DioramaPreviewShell';

export interface DioramaSeaAssetsViewerProps {
  onClose?: () => void;
  initialCamo?: CamoPresetId;
}

export const DioramaSeaAssetsViewer: React.FC<DioramaSeaAssetsViewerProps> = ({
  onClose,
  initialCamo = 'naval_slate',
}) => (
  <DioramaPreviewShell
    initialTab="sea"
    initialCamo={initialCamo}
    onClose={onClose}
  />
);

export default DioramaSeaAssetsViewer;
