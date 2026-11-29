import React from 'react';
import { BackHeader, Screen } from '@/components/ui';
import { ModelLibrary } from '@/components/ModelLibrary';

/** Boutique — Model Library (signed model release required). */
export default function BoutiqueModels() {
  return (
    <Screen header={<BackHeader title="Model Library" sub="Models who wear your collection" />}>
      <ModelLibrary />
    </Screen>
  );
}
