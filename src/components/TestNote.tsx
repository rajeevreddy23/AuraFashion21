import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { Notice } from './ui';
import { TEST_MODE } from '@/services/customOrders';

const TEXT = {
  pay: 'Payments are not switched on yet. You can try every step, but no money is taken and nothing is sent.',
  order: 'Payments and boutique orders are not switched on yet. This is a test order saved on this device: no money moves and nothing is made.',
  request: 'Boutiques are not connected yet. Your request is saved on this device, ready for when they are.',
  boutique: 'Customer orders and payments are not connected yet. You will only see test requests made with this account on this device.',
};
/** Says plainly when an order or payment is only a test. Shows nothing once the server is connected. */
export function TestNote({ about, style }: { about: keyof typeof TEXT; style?: StyleProp<ViewStyle> }) {
  return TEST_MODE ? <Notice tone="gold" icon="science" title="Test mode" text={TEXT[about]} style={style} /> : null;
}
