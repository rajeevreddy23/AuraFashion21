/** A design preset drawn on a shaded model — used by the design library, Draw tab and shop cards. */
import React, { useMemo } from 'react';
import { SketchArt } from './SketchArt';
import { templateSpec } from './garment';
import { GarmentSpec, TemplateId } from './types';

export function GarmentArt({ template, spec, figure = 'female', skin, uid, background = 'transparent', showFigure = true }: {
  template: TemplateId; spec?: Partial<GarmentSpec>; figure?: 'female' | 'male' | 'none'; skin?: string; uid: string; background?: string; showFigure?: boolean;
}) {
  const view = useMemo(
    () => ({ garment: { ...templateSpec(template), ...spec, template }, showGarment: true, layers: [], figure: showFigure ? figure : ('none' as const), skin }),
    [template, spec, figure, skin, showFigure],
  );
  return <SketchArt view={view} uid={uid} showGuide={showFigure} background={background} />;
}
