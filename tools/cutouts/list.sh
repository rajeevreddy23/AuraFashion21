#!/bin/sh
# Rebuild the list of cutouts after adding or removing files in assets/images/genz-cut/.
cd "$(dirname "$0")/../.." || exit 1
{
  echo "import type { ImageSourcePropType } from 'react-native';"
  echo
  echo "/** Garments cut out of their studio photo (tools/cutouts). Written by tools/cutouts/list.sh; pieces that did not cut cleanly are left out. */"
  echo "export const CUTS: Record<string, ImageSourcePropType> = {"
  for f in assets/images/genz-cut/*.webp; do n=$(basename "$f" .webp); echo "  '$n-front': require('../../assets/images/genz-cut/$n.webp'),"; done
  echo "};"
} > src/data/images.cut.ts
