/** Off-screen renderers used for high-resolution export and for the generation upload (no figure guide). */
import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { registerExport } from './exportImage';
import { SketchArt } from './SketchArt';
import { SketchDoc } from './types';
import { useEditor } from './store';

export function ExportHost({ doc: given, pencil }: { doc?: SketchDoc | null; pencil?: boolean }) {
  const edDoc = useEditor((s) => s.doc);
  const doc = given ?? edDoc;
  const front = useRef<any>(null);
  const back = useRef<any>(null);
  useEffect(() => {
    registerExport('front', { svg: front.current, domId: 'export-front' });
    registerExport('back', { svg: back.current, domId: 'export-back' });
  });
  if (!doc) return null;
  return (
    <View pointerEvents="none" style={st.host}>
      <View nativeID="export-front" style={st.box}><SketchArt view={doc.views.front} uid="x-front" svgRef={front} showGuide={false} width={300} height={400} pencil={pencil} /></View>
      <View nativeID="export-back" style={st.box}><SketchArt view={doc.views.back} uid="x-back" svgRef={back} showGuide={false} width={300} height={400} pencil={pencil} /></View>
    </View>
  );
}

const st = StyleSheet.create({
  host: { position: 'absolute', left: -2000, top: 0, opacity: 0, flexDirection: 'row' },
  box: { width: 300, height: 400 },
});
