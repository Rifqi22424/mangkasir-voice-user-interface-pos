import {
  View,
  StyleSheet,
  ScrollView,
  Animated,
  ToastAndroid,
} from 'react-native';
import DatePickerInput from '../../../components/element/DatePickerInput/DatePickerInput';
import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { RootStackParamList } from '../../../navigation/RootParamList';
import { Product } from '../../../types/ProductInterface';
import { useDimensions, windowHeight } from '../../../utils/dimensi';
import { GlobalStyles } from '../../../contants/GlobalStyles';
import HeaderScreen from '../../../components/HeaderScreen/HeaderScreen';
import { StackNavigationProp } from '@react-navigation/stack';
import PaymentMethodComponent from '../../../components/Payment/PaymentMethodComponent';
import useOrderDetail from '../../../hooks/useOrderDetail';
import TaxDiscountModal from '../../../components/Modal/TaxDiscountModal';
import TaxDiscountSection from './components/TaxDiscountSection';
import OrderSummary from './components/OrderSummary';
import PriceBreakdown from './components/PriceBreakdown';
import PaymentSection from './components/PaymentSection';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Divider } from 'react-native-paper';
import Colors from '../../../contants/Colors';
import { useKeyboard } from '../../../hooks/useKeyboard';
import { RouteProp, useRoute, useNavigation } from '@react-navigation/native';
import { useContinuousVoiceMode } from '../../../hooks/useContinuousVoiceMode';
import { useVoiceInteractionDev } from '../../../hooks/useVoiceInteractionDev';
import VoiceFloatingOverlay from '../../../components/VoiceFloatingOverlay';
import ManualCommandFloatingOverlay from '../../../components/ManualCommandFloatingOverlay';
import { pickPostPaymentVoiceAction } from '../../../utils/voiceDevPostPaymentExecutor';
import { type StageMode, detectVoiceArmCommand } from '../../../utils/voiceInteraction';
import { executePaymentVoiceCommands } from '../../../utils/voiceDevPaymentExecutor';
import { formatCurrencyInput } from '../../../utils/transactionUtils';
import { useVoiceConfirmation } from '../../../hooks/useVoiceConfirmation';
import { useVoiceArmedState } from '../../../hooks/useVoiceArmedState';

export type SuccessTransactionNavigationProp = StackNavigationProp<
  RootStackParamList,
  'SuccessTransaction'
>;

export interface CartInterface {
  item: Product;
  quantity: number;
}

const EMPTY_PRODUCT_NAMES: string[] = [];

const OrderDetail = () => {
  const route = useRoute<RouteProp<RootStackParamList, 'OrderDetail'>>();
  const isVoiceRouted = route.params?.voiceEnabled ?? false;
  const { isTablet } = useDimensions();

  const {
    isEnabled: isVoiceModeEnabled,
    isListening: isVoiceListening,
    lastSpeech,
    speechVersion,
    toggle: toggleVoiceMode,
    enable: enableVoiceMode,
    disable: disableVoiceMode,
  } = useContinuousVoiceMode({ locale: 'id-ID' });

  const {
    totalAmountWithOutTaxDiscount,
    totalAmount,
    cartData,
    carts,
    changeAmount,
    customers,
    discountAmount,
    handleTransaction,
    paymentAmount,
    loading,
    setPaymentAmount,
    taxAmount,
    handleRemoveItemFromCart,
    handleClearCart,
    tabName,
    filteredCartByTab,
    discountData,
    t,
    setSelectedPaymentMethod,
    selectedPaymentMethod,
    handleChangeText,
    currency,
    setSelectedDiscount,
    selectedDiscount,
    nominalDiscount,
    totalInputValue,
    setTotalInputValue,
    setNominalDiscount,
    setTransactionDate,
    isTotalInputFocused,
    handleTotalInputFocus,
    handleTotalInputChange,
    handleTotalInputBlur,
    handleTotalInputSubmit,
    handleResetNominalDiscount,
    taxName,
    taxValue,
    discountName,
    discountValue,
    handleDiscountReset,
    resetDiscountKey,
    isFirstInput,
    selection,
    handleExactPayment,
    handleSelectDiscount,
    transactionDate,
    showDatePicker,
    setShowDatePicker,
    onDateChange,
  } = useOrderDetail();

  const navigation = useNavigation<any>();
  const processedTickRef = useRef(0);

  const handleVoiceStageChange = useCallback((nextStage: StageMode) => {
    if (nextStage === 'product_customer') {
      navigation.goBack();
    }
    if (nextStage === 'post_payment') {
      handleTransaction();
    }
  }, [navigation, handleTransaction]);

  const [isManualModeEnabled, setIsManualModeEnabled] = useState(false);
  const [manualSpeech, setManualSpeech] = useState('');
  const [manualSpeechVersion, setManualSpeechVersion] = useState(0);

  // Voice detection is always listening (mic on by default). Saying the wake
  // word ("Mangkasir"/"Mang Kasir"/"Kasir") arms it so speech starts turning
  // into commands; saying "Hentikan"/"Matikan" disarms it again. The mic
  // itself only fully stops via the floating overlay's power button. The
  // armed/disarmed (Aktif/Siaga) state is shared with TabOrder and persists
  // across remounts and app restarts, so it carries over automatically.
  const [isVoiceArmed, setIsVoiceArmed] = useVoiceArmedState();
  const armVersionRef = useRef(-1);

  useEffect(() => {
    if (!isVoiceModeEnabled) return;
    if (!lastSpeech || lastSpeech === '...') return;
    if (speechVersion === armVersionRef.current) return;
    armVersionRef.current = speechVersion;

    const armCommand = detectVoiceArmCommand(lastSpeech);
    if (armCommand === 'arm') {
      setIsVoiceArmed(true);
    } else if (armCommand === 'disarm') {
      setIsVoiceArmed(false);
    }
  }, [isVoiceModeEnabled, lastSpeech, speechVersion]);

  // Mic turned fully off (power button) — can't stay armed without a mic.
  useEffect(() => {
    if (!isVoiceModeEnabled) {
      setIsVoiceArmed(false);
    }
  }, [isVoiceModeEnabled]);

  const isInteractionEnabled = isVoiceArmed || isManualModeEnabled;
  const currentTranscript = isManualModeEnabled ? manualSpeech : lastSpeech;
  const currentTranscriptVersion = isManualModeEnabled ? manualSpeechVersion : speechVersion;

  useEffect(() => {
    if (isVoiceArmed) {
      setIsManualModeEnabled(false);
    }
  }, [isVoiceArmed]);

  useEffect(() => {
    if (!isVoiceArmed && !isManualModeEnabled) {
      processedTickRef.current = 0;
    }
  }, [isVoiceArmed, isManualModeEnabled]);

  useEffect(() => {
    if (!isManualModeEnabled) {
      setManualSpeech('');
    }
  }, [isManualModeEnabled]);

  const handleToggleManualMode = useCallback(() => {
    setIsManualModeEnabled(prev => {
      const next = !prev;
      if (next) {
        setIsVoiceArmed(false);
      }
      return next;
    });
  }, []);

  const handleSubmitManualCommand = useCallback((command: string) => {
    if (!command.trim()) return;
    setManualSpeech(command);
    setManualSpeechVersion(prev => prev + 1);
  }, []);

  const {
    activeModule: activeVoiceModule,
    commands: voiceCommands,
    message: voiceMessage,
    interactionTick,
  } = useVoiceInteractionDev({
    isEnabled: isInteractionEnabled,
    transcript: currentTranscript,
    transcriptVersion: currentTranscriptVersion,
    isTabletLayout: isTablet,
    productNames: EMPTY_PRODUCT_NAMES,
    interactionMode: 'eager',
    initialModule: 'payment_method',
    layoutOverride: 'mobile',
    stageOverride: 'payment_method',
    onStageChange: handleVoiceStageChange,
  });

  const detectedIntent = useMemo(() => {
    if (!voiceCommands || voiceCommands.length === 0) return '';
    return voiceCommands.map(cmd => {
      const slotsStr = cmd.slots && Object.keys(cmd.slots).length > 0
        ? ` (${Object.entries(cmd.slots).map(([k, v]) => `${k}: ${v}`).join(', ')})`
        : '';
      return `${cmd.intent}${slotsStr}`;
    }).join(', ');
  }, [voiceCommands]);

  useEffect(() => {
    if (isVoiceRouted && !isVoiceModeEnabled) {
      enableVoiceMode();
    }
  }, [enableVoiceMode, isVoiceModeEnabled, isVoiceRouted]);

  // clear_cart and cancel_transaction are destructive (both end up clearing
  // the cart, and cancel_transaction also navigates away) — confirm with
  // "iya"/"ga" before applying either one.
  const { requestConfirmation: requestOrderDetailConfirmation } = useVoiceConfirmation<void>({
    transcript: currentTranscript,
    transcriptVersion: currentTranscriptVersion,
    onConfirm: () => {
      handleClearCart();
    },
    onCancel: kind => {
      const message = kind === 'cancel_transaction' ? 'Transaksi dilanjutkan' : 'Kosongkan keranjang dibatalkan';
      ToastAndroid.show(message, ToastAndroid.SHORT);
    },
  });

  const requestClearCart = useCallback(() => {
    ToastAndroid.show('Konfirmasi kosongkan keranjang? Bilang "iya" atau "ga"', ToastAndroid.LONG);
    requestOrderDetailConfirmation('clear_cart', undefined);
  }, [requestOrderDetailConfirmation]);

  // Effect for post_payment actions
  useEffect(() => {
    if ((!isVoiceArmed && !isManualModeEnabled) || loading) return;
    if (activeVoiceModule !== 'post_payment') return;
    if (voiceCommands.length === 0) return;
    if (interactionTick <= processedTickRef.current) return;
    processedTickRef.current = interactionTick;

    const action = pickPostPaymentVoiceAction(voiceCommands);
    if (!action) return;

    if (action === 'cancel_transaction') {
      ToastAndroid.show('Konfirmasi batalkan transaksi? Bilang "iya" atau "ga"', ToastAndroid.LONG);
      requestOrderDetailConfirmation('cancel_transaction', undefined);
      return;
    }

    if (action === 'print_receipt' || action === 'share_receipt') {
      handleTransaction(action);
      return;
    }

    handleTransaction();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactionTick]);

  // Effect for payment_method actions
  useEffect(() => {
    if ((!isVoiceArmed && !isManualModeEnabled) || loading) return;
    if (activeVoiceModule !== 'payment_method') return;
    if (voiceCommands.length === 0) return;
    if (interactionTick <= processedTickRef.current) return;
    processedTickRef.current = interactionTick;

    executePaymentVoiceCommands(voiceCommands, {
      setSelectedPaymentMethod,
      setSelectedDiscount: value => setSelectedDiscount(value as any),
      setNominalDiscount,
      setTotalInputValue,
      setPaymentAmount,
      setTransactionDate,
      handleDiscountReset,
      handleClearCart: requestClearCart,
      formatCurrencyInput: value => formatCurrencyInput(value, currency),
      totalAmountWithOutTaxDiscount,
      totalAmount,
      discountData,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactionTick]);

  const [discountModalVisible, setDiscountModalVisible] = useState(false);
  const { animatedHeight } = useKeyboard();

  return (
    <SafeAreaView
      style={{ flex: 1 }}
      // behavior="padding"
    >
      <View
        style={{
          flex: 1,
      backgroundColor: Colors.tertiary,
          // justifyContent: 'space-between',
        }}
      >
        <View style={[GlobalStyles.container]}>
          <HeaderScreen title={t('menu.detailOrder')} arrowgoBack />
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="always">
            <View
              style={{
                paddingTop: 14,
                paddingBottom: 14,
                paddingHorizontal: 16,
                backgroundColor: 'white',
                borderRadius: 24,
                marginBottom: 10,
                gap: 10,
              }}
            >
              <DatePickerInput
                label={t('detailOrder.date')}
                value={transactionDate}
                onChange={onDateChange}
                maximumDate={new Date()}
                // customStyle={{
                //   borderRadius: 14,
                // }}
              />
              <TaxDiscountSection
                selectedDiscount={selectedDiscount}
                discountData={discountData}
                setSelectedDiscount={handleSelectDiscount}
                handleDiscountReset={handleDiscountReset}
                resetDiscountKey={resetDiscountKey}
                setDiscountModalVisible={setDiscountModalVisible}
              />
              <PaymentMethodComponent
                selectPayment={selectedPaymentMethod}
                setSelectPayment={setSelectedPaymentMethod}
              />
            </View>
            <View
              style={[
                styles.card,
                {
                  paddingVertical: 16,
                  paddingBottom: windowHeight * 0.2,
                },
              ]}
            >
              <OrderSummary
                tabName={tabName}
                filteredCartByTab={filteredCartByTab}
                handleClearCart={handleClearCart}
                t={t}
              />
                    <Divider />
              <PriceBreakdown
                totalAmountWithOutTaxDiscount={totalAmountWithOutTaxDiscount}
                taxAmount={taxAmount}
                discountAmount={discountAmount}
                totalAmount={totalAmount}
                currency={currency}
                nominalDiscount={nominalDiscount}
                handleResetNominalDiscount={handleResetNominalDiscount}
                taxName={taxName}
                taxValue={taxValue}
                discountName={discountName}
                discountValue={discountValue}
                t={t}
              />
            </View>
          </ScrollView>
        </View>
        <PaymentSection
          paymentAmount={paymentAmount}
          changeAmount={changeAmount}
          loading={loading}
          currency={currency}
          selection={selection}
          handleChangeText={handleChangeText}
          handleTransaction={handleTransaction}
          totalAmount={totalAmount}
          isFirstInput={isFirstInput}
          handleExactPayment={handleExactPayment}
          totalInputValue={totalInputValue}
          isTotalInputFocused={isTotalInputFocused}
          handleTotalInputFocus={handleTotalInputFocus}
          handleTotalInputChange={handleTotalInputChange}
          handleTotalInputBlur={handleTotalInputBlur}
          handleTotalInputSubmit={handleTotalInputSubmit}
          t={t}
        />
        <Animated.View style={{ height: animatedHeight }} />
        <TaxDiscountModal
          visible={discountModalVisible}
          onClose={() => setDiscountModalVisible(false)}
          type="discount"
          onSuccess={createdDiscount => {
            setSelectedDiscount(createdDiscount.id.toString());
            setDiscountModalVisible(false);
          }}
        />
        
          <VoiceFloatingOverlay
            isEnabled={isVoiceModeEnabled}
            isListening={isVoiceListening}
            transcript={lastSpeech}
            activeModule={activeVoiceModule}
            interactionMessage={voiceMessage}
            detectedIntent={detectedIntent}
            isArmed={isVoiceArmed}
            onToggle={toggleVoiceMode}
            onClose={disableVoiceMode}
          />

          <ManualCommandFloatingOverlay
            isEnabled={isManualModeEnabled}
            activeModule={activeVoiceModule}
            interactionMessage={voiceMessage}
            detectedIntent={detectedIntent}
            onToggle={handleToggleManualMode}
            onClose={useCallback(() => setIsManualModeEnabled(false), [])}
            onSubmitCommand={handleSubmitManualCommand}
          />
        
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'white',
    paddingHorizontal: 16,
    borderRadius: 24,
    marginBottom: 16,
    paddingTop: 16,
  },
});

export default OrderDetail;
