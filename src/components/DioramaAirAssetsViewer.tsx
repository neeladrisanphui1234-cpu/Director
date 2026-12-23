import React from 'react';
import { CamoPresetId } from '../sim/dioramaSeaAssets';
import { DioramaPreviewShell } from './DioramaPreviewShell';

export interface DioramaAirAssetsViewerProps {
  onClose?: () => void;
  initialCamo?: CamoPresetId;
}

export const DioramaAirAssetsViewer: React.FC<DioramaAirAssetsViewerProps> = ({
  onClose,
  initialCamo = 'naval_slate',
}) => (
  <DioramaPreviewShell
    initialTab="air"
    initialCamo={initialCamo}
    onClose={onClose}
  />
);

export default DioramaAirAssetsViewer;
