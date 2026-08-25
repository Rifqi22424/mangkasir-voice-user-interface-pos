import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, ToastAndroid, Alert } from 'react-native';
import {
  runVoiceInteraction,
  MODULE_STAGE_MAPPING,
  visibleModulesForStage,
  detectVoiceArmCommand,
  detectVoiceConfirmation,
  type LayoutMode,
  type StageMode,
  type VoiceInteractionMode,
  type VoiceTestMode,
} from '../utils/voiceInteraction';
import type { DiscountOption } from '../utils/parsePaymentMethod';
import type { ParsedVoiceCommand } from '../utils/parseIntent';
import { VoiceIntent, VoiceSlots } from '../contants/voice';
import { logVoiceInteraction, getVoiceLogPath } from '../utils/voiceLogger';

type UseVoiceInteractionDevOptions = {
  isEnabled: boolean;
  transcript: string;
  transcriptVersion: number;
  isTabletLayout: boolean;
  productNames: string[];
  discountOptions?: DiscountOption[];
  customerNames?: string[];
  interactionMode?: VoiceInteractionMode;
  initialModule?: VoiceTestMode;
  layoutOverride?: LayoutMode;
  stageOverride?: StageMode;
  onStageChange?: (nextStage: StageMode) => void;
};

type VoiceInteractionDevResult = {
  commands: ParsedVoiceCommand[];
  message: string;
  interactionTick: number;
};

const EMPTY_RESULT: VoiceInteractionDevResult = {
  commands: [],
  message: '',
  interactionTick: 0,
};

const EMPTY_DISCOUNT_OPTIONS: DiscountOption[] = [];

const EMPTY_CUSTOMER_NAMES: string[] = [];

const getIntentModuleAndStage = (
  intent: VoiceIntent,
  slots: VoiceSlots,
  layout: LayoutMode,
): { stage: StageMode; module: VoiceTestMode } => {
  if (intent === 'stage_navigation') {
    const stage = slots?.stage as StageMode;
    const module = visibleModulesForStage(layout, stage)[0] ?? 'product_selection';
    return { stage, module };
  }

  let module: VoiceTestMode = 'product_selection';
  if (intent === 'add_product' || intent === 'decrease_product' || intent === 'edit_quantity' || intent === 'delete_product' ) {
    module = 'product_selection';
  } else if (
    [
      'add_walkin',
      'delete_tab',
      'upgrade_walkin',
      'edit_customer',
      'search_customer',
      'create_customer',
    ].includes(intent)
  ) {
    module = 'customer_selection';
  } else if (
    [
      'change_payment_method',
      'add_discount',
      'change_tx_date',
      'remove_discount',
      'change_total_payment',
      'clear_cart',
      'add_nominal_payment',
    ].includes(intent)
  ) {
    module = 'payment_method';
  } else if (intent === 'finish') {
    module = 'payment_method';
  } else if (
    ['print_receipt', 'share_receipt', 'cancel_transaction'].includes(intent)
  ) {
    module = 'post_payment';
  }

  const stage = MODULE_STAGE_MAPPING[layout][module];
  return { stage, module };
};

const showNoIntentToast = () => {
  if (Platform.OS === 'android') {
    ToastAndroid.show('Tidak terdeteksi', ToastAndroid.SHORT);
  } else {
    Alert.alert('Tidak terdeteksi');
  }
};

export const useVoiceInteractionDev = ({
  isEnabled,
  transcript,
  transcriptVersion,
  isTabletLayout,
  productNames,
  discountOptions = EMPTY_DISCOUNT_OPTIONS,
  customerNames = EMPTY_CUSTOMER_NAMES,
  interactionMode = 'eager',
  initialModule = 'product_selection',
  layoutOverride,
  stageOverride,
  onStageChange,
}: UseVoiceInteractionDevOptions) => {
  const initialStage = stageOverride ?? (isTabletLayout ? 'main' : 'product_customer');

  const [activeModule, setActiveModule] = useState<VoiceTestMode>(initialModule);
  const [currentStage, setCurrentStage] = useState<StageMode>(initialStage);
  const [result, setResult] = useState<VoiceInteractionDevResult>(EMPTY_RESULT);
  const moduleOrder: VoiceTestMode[] = [
  'customer_selection',
  'product_selection',
  'payment_method',
  'post_payment',
];
  const [commandQueue, setCommandQueue] = useState<Array<{ command: ParsedVoiceCommand; targetStage: StageMode; targetModule: VoiceTestMode }>>([]);

  console.log("result ", result);
  console.log("commandQueue ", commandQueue);

  const onStageChangeRef = useRef(onStageChange);
  useEffect(() => {
    onStageChangeRef.current = onStageChange;
  }, [onStageChange]);

  const activeModuleRef = useRef<VoiceTestMode>(activeModule);
  activeModuleRef.current = activeModule;

  const stageRef = useRef<StageMode>(currentStage);
  stageRef.current = currentStage;

  const layout = layoutOverride ?? (isTabletLayout ? 'tablet' : 'mobile');

  useEffect(() => {
    setActiveModule(initialModule);
  }, [initialModule]);

  useEffect(() => {
    setCurrentStage(initialStage);
  }, [initialStage]);

  // 1. Process new transcript transcripts and load the queue
  const lastVersionRef = useRef(-1);
  useEffect(() => {
    if (!isEnabled) {
      setResult(EMPTY_RESULT);
      setCommandQueue([]);
      return;
    }

    if (!transcript || transcript === '...') {
      return;
    }

    if (transcriptVersion === lastVersionRef.current) {
      return;
    }
    lastVersionRef.current = transcriptVersion;

    const interaction = runVoiceInteraction({
      input: transcript,
      layout,
      interactionMode,
      stage: stageRef.current,
      activeModule: activeModuleRef.current,
      productNames,
      discountOptions,
      customerNames,
    });

    logVoiceInteraction(transcript, interaction).then(() => {
      console.log('[voiceLogger] log saved to:', getVoiceLogPath());
    });

    console.log("interaction.commands d2 ", interaction.commands);

    // Wake word / arm-disarm / yes-no answers are recognized voice
    // interactions in their own right, not a failed detection — don't
    // toast "Tidak terdeteksi" over them.
    const isSystemPhrase =
      detectVoiceArmCommand(transcript) !== null || detectVoiceConfirmation(transcript) !== null;

    if (interactionMode === 'eager') {
      if (interaction.commands.length > 0) {
        const tagged = interaction.commands.map(cmd => {
          const { stage: targetStage, module: targetModule } = getIntentModuleAndStage(cmd.intent, cmd.slots, layout);
          return { command: cmd, targetStage, targetModule };
        });

        // Filter out commands from stages prior to the current stage,
        // but always allow stage_navigation commands (enables backward navigation)
        const stageOrder = layout === 'tablet' ? ['main', 'post_payment'] : ['product_customer', 'payment_method', 'post_payment'];
        const currentStageIdx = stageOrder.indexOf(stageRef.current);
        const filtered = tagged.filter(item => {
          if (item.command.intent === 'stage_navigation') return true;
          const targetIdx = stageOrder.indexOf(item.targetStage);
          return targetIdx >= currentStageIdx;
        });

        const sorted = filtered
          .map((item, index) => ({ item, index }))
          .sort((a, b) => {
            const aIdx = moduleOrder.indexOf(a.item.targetModule);
            const bIdx = moduleOrder.indexOf(b.item.targetModule);

            if (aIdx !== bIdx) {
              return aIdx - bIdx;
            }

            return a.index - b.index;
          })
          .map(x => x.item);

        setCommandQueue(sorted);
      } else if (interaction.stageChanged) {
        // Pure stage-nav phrase, nothing to run first
        onStageChangeRef.current?.(interaction.nextStage);
        setCurrentStage(interaction.nextStage);
        if (interaction.nextModule !== activeModuleRef.current) {
          setActiveModule(interaction.nextModule);
        }
        setResult(prev => ({
          commands: [],
          message: interaction.message,
          interactionTick: prev.interactionTick + 1,
        }));
      } else if (!isSystemPhrase) {
        showNoIntentToast();
      }
    } else {
      // Safety/standard mode
      if (interaction.stageChanged) {
        onStageChangeRef.current?.(interaction.nextStage);
        setCurrentStage(interaction.nextStage);
        if (interaction.nextModule !== activeModuleRef.current) {
          setActiveModule(interaction.nextModule);
        }
        setResult(prev => ({
          commands: [],
          message: interaction.message,
          interactionTick: prev.interactionTick + 1,
        }));
      } else {
        if (interaction.nextModule !== activeModuleRef.current) {
          setActiveModule(interaction.nextModule);
        }
        setResult(prev => ({
          commands: interaction.commands,
          message: interaction.message,
          interactionTick: prev.interactionTick + 1,
        }));
        if (interaction.commands.length === 0 && !isSystemPhrase) {
          showNoIntentToast();
        }
      }
    }
  }, [
    discountOptions,
    customerNames,
    interactionMode,
    isEnabled,
    layout,
    productNames,
    transcript,
    transcriptVersion,
  ]);

  // 2. Process the command queue sequentially
  useEffect(() => {
  if (interactionMode !== 'eager') return;
  if (commandQueue.length === 0) return;

  const timer = setTimeout(() => {
    const currentStageVal = currentStage;
    const nextItem = commandQueue[0];

    if (nextItem.targetStage === currentStageVal) {
      const currentStageCommands: ParsedVoiceCommand[] = [];
      let i = 0;
      const targetModule = nextItem.targetModule;

      while (
        i < commandQueue.length &&
        commandQueue[i].targetStage === currentStageVal &&
        commandQueue[i].targetModule === targetModule
      ) {
        currentStageCommands.push(commandQueue[i].command);
        i++;
      }

      if (activeModuleRef.current !== targetModule) {
        setActiveModule(targetModule);
      }

      setResult(prev => ({
        commands: currentStageCommands,
        message: '',
        interactionTick: prev.interactionTick + 1,
      }));

      setCommandQueue(prev => prev.slice(i));
    } else {
      const targetStage = nextItem.targetStage;
      const targetModule = nextItem.targetModule;

      onStageChangeRef.current?.(targetStage);
      setCurrentStage(targetStage);
      setActiveModule(targetModule);
    }
  }, 500);

  return () => clearTimeout(timer);
}, [commandQueue, currentStage, interactionMode]);

  return useMemo(
    () => ({
      activeModule,
      commands: result.commands,
      message: result.message,
      interactionTick: result.interactionTick,
    }),
    [activeModule, result.commands, result.interactionTick, result.message],
  );
};
