import React from 'react';
import { CamoPresetId } from '../sim/dioramaSeaAssets';
import { DioramaPreviewShell } from './DioramaPreviewShell';

export interface DioramaGroundAssetsViewerProps {
  onClose?: () => void;
  initialCamo?: CamoPresetId;
}

export const DioramaGroundAssetsViewer: React.FC<DioramaGroundAssetsViewerProps> = ({
  onClose,
  initialCamo = 'naval_slate',
}) => (
  <DioramaPreviewShell
    initialTab="ground"
    initialCamo={initialCamo}
    onClose={onClose}
  />
);

export default DioramaGroundAssetsViewer;
