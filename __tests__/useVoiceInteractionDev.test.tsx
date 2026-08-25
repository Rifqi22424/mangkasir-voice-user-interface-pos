import React, { useEffect, useState, useRef } from 'react';
import { act, create } from 'react-test-renderer';
import { useVoiceInteractionDev } from '../src/hooks/useVoiceInteractionDev';
import type { StageMode, VoiceTestMode } from '../src/utils/voiceInteraction';

const TestComponent = ({
  isEnabled,
  transcript,
  transcriptVersion,
  onStageChange,
  logRef,
}: {
  isEnabled: boolean;
  transcript: string;
  transcriptVersion: number;
  onStageChange: (stage: StageMode) => void;
  logRef: React.MutableRefObject<any[]>;
}) => {
  const [stage, setStage] = useState<StageMode>('product_customer');
  const { commands, activeModule, interactionTick } = useVoiceInteractionDev({
    isEnabled,
    transcript,
    transcriptVersion,
    isTabletLayout: false,
    productNames: ['ayam goreng', 'nasi', 'mie kuah'],
    discountOptions: [{ key: 'lebaran', value: '5' }],
    interactionMode: 'eager',
    initialModule: 'product_selection',
    stageOverride: stage,
    onStageChange: (nextStage) => {
      setStage(nextStage);
      onStageChange(nextStage);
    },
  });

  const lastLoggedTickRef = useRef(-1);
  useEffect(() => {
    if (commands.length > 0 && interactionTick > lastLoggedTickRef.current) {
      lastLoggedTickRef.current = interactionTick;
      logRef.current.push({
        stage,
        activeModule,
        commands: commands.map((c) => c.intent),
        interactionTick,
      });
    }
  }, [commands, interactionTick, stage, activeModule]);

  return null;
};

describe('useVoiceInteractionDev hook sequential execution', () => {
  test('executes multi-stage compound voice commands sequentially and transitions stage-by-stage', () => {
    const log: any[] = [];
    const logRef = { current: log };
    const stagesVisited: StageMode[] = [];

    const handleStageChange = (nextStage: StageMode) => {
      stagesVisited.push(nextStage);
    };

    let renderer: any;
    act(() => {
      renderer = create(
        <TestComponent
          isEnabled={true}
          transcript="ayam goreng nasi mie kuah pelanggan juned metode pembayaran qris diskon lebaran dibayar 10000 selesai"
          transcriptVersion={1}
          onStageChange={handleStageChange}
          logRef={logRef}
        />
      );
    });

    // Check log of executed commands
    expect(log).toHaveLength(4);

    // First batch: ran on 'product_customer' stage, product selection module
    expect(log[0].stage).toBe('product_customer');
    expect(log[0].activeModule).toBe('product_selection');
    expect(log[0].commands).toEqual([
      'add_product',
      'add_product',
      'add_product',
    ]);

    // Second batch: ran on 'product_customer' stage, customer selection module
    expect(log[1].stage).toBe('product_customer');
    expect(log[1].activeModule).toBe('customer_selection');
    expect(log[1].commands).toEqual([
      'search_customer',
    ]);

    // Third batch: ran on 'payment_method' stage after auto-transitioning
    expect(log[2].stage).toBe('payment_method');
    expect(log[2].activeModule).toBe('payment_method');
    expect(log[2].commands).toEqual([
      'change_payment_method',
      'add_discount',
      'add_nominal_payment',
    ]);

    // Fourth batch: ran on 'post_payment' stage after auto-transitioning
    expect(log[3].stage).toBe('post_payment');
    expect(log[3].activeModule).toBe('post_payment');
    expect(log[3].commands).toEqual([
      'stage_navigation',
    ]);

    // Check that we transitioned to payment_method, then to post_payment
    expect(stagesVisited).toEqual(['payment_method', 'post_payment']);
  });
});
