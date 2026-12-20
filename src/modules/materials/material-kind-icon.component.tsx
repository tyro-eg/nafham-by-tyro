import { FC } from 'react';
import {
  DescriptionRounded,
  ImageRounded,
  PictureAsPdfRounded,
  SlideshowRounded,
  TableChartRounded,
} from '@mui/icons-material';

import type { FileKind } from './materials.utils';

const KIND_ICONS: Record<FileKind, typeof DescriptionRounded> = {
  pdf: PictureAsPdfRounded,
  image: ImageRounded,
  slides: SlideshowRounded,
  sheet: TableChartRounded,
  doc: DescriptionRounded,
};

/** A shared file's icon by its kind (materials.utils fileKind) */
const MaterialKindIcon: FC<{ kind: FileKind }> = ({ kind }) => {
  const Icon = KIND_ICONS[kind];
  return <Icon aria-hidden="true" />;
};

export default MaterialKindIcon;
