import React from 'react';
import { BackHeader, Screen } from '@/components/ui';
import { ModelLibrary } from '@/components/ModelLibrary';

/** Shopper — My Models (members who have paid for anything). */
export default function MyModels() {
  return (
    <Screen header={<BackHeader title="My Models" sub="Try dresses without re-uploading" />}>
      <ModelLibrary />
    </Screen>
  );
}
