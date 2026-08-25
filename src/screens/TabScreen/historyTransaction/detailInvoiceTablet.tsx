import {View, Text, TouchableOpacity, Modal, Pressable, ActivityIndicator, Alert, ToastAndroid, StyleSheet} from 'react-native';
import React, {useMemo, useRef, useState, useEffect, useCallback} from 'react';
import Colors from '../../../contants/Colors';
import {Invoice2} from '../../../layouts/Invoice/invoiceStruk';
import PrintIcon from '../../../assets/svg/Print';
import ShareIcon from '../../../assets/svg/Share';
import RefundIcon from '../../../assets/svg/refund';
import {useTranslation} from 'react-i18next';
import {handleShare} from '../../../utils/handleShare';
import {usePrintInvoice} from '../../../hooks/usePrintInvoice';
import RefundModal from '../../../components/Modal/RefundModal';
import {postReturnTransaction} from '../../../services/refund/refundService';
import useCheckInternet from '../../../hooks/useCheckInternet';
import {useOfflineMode} from '../../../contexts/OfflineMode';
import {useNavigation} from '@react-navigation/native';
import {usePermissionCheck} from '../../../hooks/usePermissionCheck';
import {executePostPaymentVoiceCommands} from '../../../utils/voiceDevPostPaymentExecutor';
import type {ParsedVoiceCommand} from '../../../utils/parseIntent';
import {useQueryClient} from '@tanstack/react-query';
import {dashboardKeys} from '../../../hooks/useDashboard';
import {transactionKeys} from '../../../hooks/useTransactionQueries';
import {useVoiceConfirmation} from '../../../hooks/useVoiceConfirmation';
interface DetailInvoiceTabletProps {
  openModal: boolean;
  setModalOpen: any;
  storeId: any;
  user: any;
  transactionData?: any;
  paramHandleBack?: any;
  isFromScreen?: any;
  autoAction?: 'print_receipt' | 'share_receipt';
  // Voice Props
  voiceEnabled?: boolean;
  voiceCommands?: ParsedVoiceCommand[];
  voiceInteractionTick?: number;
  voiceTranscript?: string;
  voiceTranscriptVersion?: number;
  voiceActiveModule?: string;
}

const DetailInvoiceTablet: React.FC<DetailInvoiceTabletProps> = ({
  openModal,
  storeId,
  user,
  setModalOpen,
  transactionData,
  paramHandleBack,
  isFromScreen,
  autoAction,
  voiceEnabled = false,
  voiceCommands = [],
  voiceInteractionTick = 0,
  voiceTranscript = '',
  voiceTranscriptVersion = 0,
  voiceActiveModule,
}) => {
  const invoiceRef = useRef(null);
  const {t} = useTranslation();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const {hasInternet} = useCheckInternet();
  const {isOfflineMode} = useOfflineMode();
  const {canReturnTransaction} = usePermissionCheck();
  const isFromSuccessScreen = isFromScreen === "successTransactionScreen";
  
  // State management
  const [invoiceReady, setInvoiceReady] = useState(false);
  const [refundModalOpen, setRefundModalOpen] = useState(false);
  const [refundReason, setRefundReason] = useState('');
  const [hasExecutedAutoAction, setHasExecutedAutoAction] = useState(false);
  
  const {isPrinting, printInvoice} = usePrintInvoice({navigation});
  
  const defaultStoreAddress = t('detailOrder.defaultStoreAddress', {
    defaultValue: 'Alamat toko belum diatur',
  });

  const effectiveStoreId = transactionData?.storeId ?? storeId;

  // ─── Voice System ─────────────────────────────────────────────────────────

  // ─── Processed tick ref with reset (prevents depth-exceeded) ──────────
  const processedTickRef = useRef(0);

  useEffect(() => {
    if (!voiceEnabled) {
      processedTickRef.current = 0;
    }
  }, [voiceEnabled]);

  // ─── End of Voice System ──────────────────────────────────────────────

  const handleCloseModal = useCallback(() => {
    if (typeof paramHandleBack === 'function') {
      paramHandleBack();
    } else {
      handleBack();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramHandleBack]);

  // Check invoice readiness
  useEffect(() => {
    if (openModal && transactionData?.cart && transactionData.cart.length > 0) {
      setTimeout(() => setInvoiceReady(true), 500);
    } else {
      setInvoiceReady(false);
    }
  }, [openModal, transactionData]);

  const storeName = useMemo(() => {
    if (transactionData?.storeName && typeof transactionData.storeName === 'string') {
      const trimmed = transactionData.storeName.trim();
      if (trimmed.length > 0) {
        return trimmed;
      }
    }
    const stores = user?.stores || [];
    const matchedStore = stores.find((store: any) => store.id === effectiveStoreId);
    return matchedStore?.name || 'MKASIR STORE';
  }, [transactionData?.storeName, user, effectiveStoreId]);

  const storeAddress = useMemo(() => {
    const addressCandidates = [
      transactionData?.storeAddress,
      user?.stores?.find((store: any) => store.id === effectiveStoreId)
        ?.address,
      user?.userData?.address,
    ];

    for (const candidate of addressCandidates) {
      if (typeof candidate === 'string' && candidate.trim().length > 0) {
        return candidate;
      }
    }

    return defaultStoreAddress;
  }, [transactionData?.storeAddress, user, effectiveStoreId, defaultStoreAddress]);

  const handlePrint = useCallback(async () => {
    if (!invoiceReady) {
      Alert.alert(t('global.warning'), t('invoice.invoiceNotReady'));
      return;
    }

    const invoiceData = {
      store: storeName || 'MKASIR STORE',
      storeAddress,
      transactionId: transactionData?.transactionId || '',
      date: transactionData?.date || '',
      cart: transactionData?.cart || [],
      totalAmount: transactionData?.totalAmount || '0',
      totalAmountWithOutTaxDiscount: transactionData?.totalAmountWithOutTaxDiscount || '0',
      paymentMethod: transactionData?.paymentMethod || 'Cash',
      changeAmount: transactionData?.changeAmount || '0',
      tax: transactionData?.tax || 0,
      discount: transactionData?.discount || 0,
      paymentAmount: typeof transactionData?.paymentAmount === 'string' 
        ? parseFloat(transactionData.paymentAmount) 
        : transactionData?.paymentAmount || 0,
      casier: transactionData?.cashierName || '',
      customer: transactionData?.customer || ''
    };

    await printInvoice(invoiceData);
  }, [invoiceReady, transactionData, storeName, storeAddress, printInvoice, t, user]);

  const handleShareInvoice = useCallback(async () => {
    if (!invoiceReady) {
      Alert.alert(t('global.warning'), t('invoice.invoiceNotReady'));
      return;
    }

    try {
      await handleShare({invoiceRef});
    } catch (error) {
      console.error('Share error:', error);
      Alert.alert(t('global.error'), t('invoice.failedToShareInvoice'));
    }
  }, [invoiceReady, t]);

  useEffect(() => {
    if (!openModal || !invoiceReady || !autoAction || hasExecutedAutoAction) {
      return;
    }

    const runAutoAction = async () => {
      if (autoAction === 'print_receipt') {
        await handlePrint();
      } else if (autoAction === 'share_receipt') {
        await handleShareInvoice();
      }
      setHasExecutedAutoAction(true);
    };

    runAutoAction();
  }, [
    autoAction,
    handlePrint,
    handleShareInvoice,
    hasExecutedAutoAction,
    invoiceReady,
    openModal,
  ]);

  // ─── Keep stable ref to handleCloseModal for module-change watcher ────
  const handleCloseModalRef = useRef(handleCloseModal);
  handleCloseModalRef.current = handleCloseModal;

  // ─── Watch for module leaving post_payment (stage nav: "kembali"/"selesai") ──
  const prevVoiceModuleRef = useRef(voiceActiveModule);

  useEffect(() => {
    const prev = prevVoiceModuleRef.current;
    prevVoiceModuleRef.current = voiceActiveModule;

    if (
      voiceEnabled &&
      prev === 'post_payment' &&
      voiceActiveModule !== 'post_payment' &&
      openModal
    ) {
      handleCloseModalRef.current();
    }
  }, [voiceActiveModule, voiceEnabled, openModal]);

  // cancel_transaction triggers a real refund — confirm with "iya"/"ga" first.
  const {requestConfirmation: requestCancelTransactionConfirmation} = useVoiceConfirmation<string>({
    transcript: voiceTranscript,
    transcriptVersion: voiceTranscriptVersion,
    onConfirm: (_kind, reason) => {
      handleRefund(transactionData?.transactionGuid || '', reason);
    },
    onCancel: () => {
      ToastAndroid.show('Retur transaksi dibatalkan', ToastAndroid.SHORT);
    },
  });

  // ─── Voice executor effect ────────────────────────────────────────────
  useEffect(() => {
    if (!voiceEnabled) return;
    if (voiceActiveModule !== 'post_payment') return;
    if (voiceCommands.length === 0) return;
    if (voiceInteractionTick <= processedTickRef.current) return;
    processedTickRef.current = voiceInteractionTick;

    console.log("test masuk");

    executePostPaymentVoiceCommands(voiceCommands, {
      handlePrint: () => {
        handlePrint();
      },
      handleShare: () => {
        handleShareInvoice();
      },
      handleCancel: (reason?: string) => {
        if (!canReturnTransaction()) {
          ToastAndroid.show(
            'Kasir tidak dapat melakukan retur transaksi',
            ToastAndroid.SHORT,
          );
          return;
        }
        const actualReason = reason || 'voice command refund';
        ToastAndroid.show('Konfirmasi retur transaksi? Bilang "iya" atau "ga"', ToastAndroid.LONG);
        requestCancelTransactionConfirmation('cancel_transaction', actualReason);
      },
      handleFinish: () => {
        handleCloseModal();
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceInteractionTick]);
  // ─── End voice executor ───────────────────────────────────────────────

  const handleRefund = useCallback(async (guid: string, reason: string) => {
    console.log('Initiating refund for GUID:', guid, 'with reason:', reason);
    if (!guid) {
      console.error('Refund attempted but transaction GUID is missing');
      Alert.alert(t('global.error'), t('historyTransaction.refundFailed'));
      return;
    }

    if (!hasInternet) {
      Alert.alert(t('global.error'), t('global.noConection'));
      return;
    }

    try {
      console.log('Refund request payload:', {transactionGuid: guid, reason});
      const res = await postReturnTransaction({
        transactionGuid: guid,
        reason,
      });

      queryClient.setQueriesData(
        {queryKey: dashboardKeys.all},
        (oldData: any) => {
          if (!oldData || typeof oldData !== 'object') {
            return oldData;
          }

          const transactionList = Array.isArray(oldData.transaction)
            ? oldData.transaction
            : [];

          const nextTransactionList = transactionList.filter(
            (trx: any) =>
              trx?.guid !== guid && trx?.transactionGuid !== guid,
          );

          if (nextTransactionList.length === transactionList.length) {
            return oldData;
          }

          const nextSubtotal = nextTransactionList.reduce(
            (total: number, trx: any) => total + (Number(trx?.subTotal) || 0),
            0,
          );

          return {
            ...oldData,
            transaction: nextTransactionList,
            salesAndIncome: {
              ...oldData.salesAndIncome,
              totalSales: nextTransactionList.length,
              subTotal: nextSubtotal,
            },
          };
        },
      );

      queryClient.invalidateQueries({queryKey: dashboardKeys.all});
      queryClient.invalidateQueries({queryKey: transactionKeys.all});

      console.log('Refund successful:', res);
      ToastAndroid.show(t('historyTransaction.refundSuccess'), ToastAndroid.SHORT);
      handleCloseModal();
    } catch (error: any) {
      console.error('Refund error:', error);
      const serverMessage = error?.response?.data?.message || error?.message || 'Unknown error';
      ToastAndroid.show(serverMessage || t('historyTransaction.refundFailed'), ToastAndroid.SHORT);
    } finally {
      setRefundModalOpen(false);
    }
  }, [hasInternet, setModalOpen, handleCloseModal, t]);

  const handleBack = () => {
    if (isPrinting) {
      Alert.alert(
        t('invoice.printingInProgress'),
        t('invoice.waitForPrintingComplete'),
        [
          {text: t('global.wait'), style: 'cancel'},
          {text: t('global.forceExit'), onPress: () => setModalOpen(false), style: 'destructive'},
        ],
      );
    } else {
      setModalOpen(false);
    }
  };

  if (!openModal) return null;

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 10, elevation: 10 }]}>
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
        }}>
        {/* Backdrop — separate from content so it doesn't swallow scroll events */}
        <Pressable style={{position: 'absolute', top: 0, left: 0, right: 0, bottom: 0}} onPress={handleCloseModal} />
        <View
          style={{
            width: 400,
            alignSelf: 'flex-end',
            backgroundColor: Colors.tertiary,
          }}
          >
          <Invoice2
            store={storeName}
            t={t}
            ref={invoiceRef}
            cart={transactionData?.cart || []}
            changeAmount={transactionData?.changeAmount || '0'}
            paymentAmount={transactionData?.paymentAmount || '0'}
            totalAmount={transactionData?.totalAmount || '0'}
            date={transactionData?.date || ''}
            discount={transactionData?.discount || 0}
            tax={transactionData?.tax || 0}
            customer={transactionData?.customer}
            fullName={transactionData?.cashierName || 'Kasir'}
            tabName={transactionData?.cashierName || 'Kasir'}
            transactionId={transactionData?.transactionId || ''}
            totalAmountWithOutTaxDiscount={transactionData?.totalAmountWithOutTaxDiscount || '0'}
            storeAddress={storeAddress}
            paymentMethod={transactionData?.paymentMethod || 'Cash'}
            flag={transactionData?.flag}
          />
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              backgroundColor: 'white',
              gap: 10,
              paddingHorizontal: 18,
              paddingTop: 10,
              paddingBottom: 10,
              marginBottom: 60,
            }}>
            <TouchableOpacity
              onPress={handleShareInvoice}
              disabled={isPrinting || !invoiceReady}
              style={{
                width: 48,
                height: 48,
                borderRadius: 100,
                backgroundColor: isPrinting || !invoiceReady ? '#ccc' : '#F5F9FE',
                justifyContent: 'center',
                alignItems: 'center',
                flex: 1,
              }}>
              <ShareIcon fill={isPrinting || !invoiceReady ? '#666' : Colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handlePrint}
              disabled={isPrinting || !invoiceReady}
              style={{
                width: 48,
                height: 48,
                borderRadius: 100,
                backgroundColor: isPrinting || !invoiceReady ? '#ccc' : '#F5F9FE',
                justifyContent: 'center',
                alignItems: 'center',
                flex: 1,
              }}>
              {isPrinting ? (
                <ActivityIndicator size="small" color={Colors.primary} />
              ) : (
                <PrintIcon fill={!invoiceReady ? '#666' : Colors.primary} />
              )}
            </TouchableOpacity>
            {!isOfflineMode && transactionData?.flag !== 'cancel' && (
              <TouchableOpacity
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 100,
                  backgroundColor: Colors.refundSecondary,
                  justifyContent: 'center',
                  alignItems: 'center',
                  flex: 1,
                }}
                onPress={() => {
                  if (!canReturnTransaction()) {
                    ToastAndroid.show(
                      'Kasir tidak dapat melakukan retur transaksi',
                      ToastAndroid.SHORT,
                    );
                    return;
                  }
                  setRefundModalOpen(true);
                }}>
                <RefundIcon width={24} height={24} fill="white" />
              </TouchableOpacity>
            )}
            <Pressable
              onPress={handleCloseModal}
              style={{
                backgroundColor: Colors.primary,
                paddingVertical: 12,
                width: '50%',
                borderRadius: 100,
                flex: 5,
              }}>
              <Text style={{color: 'white', textAlign: 'center'}}>
              {isFromSuccessScreen ? t('historyTransaction.done') : t('global.back')}
              </Text>
            </Pressable>
          </View>
        </View>

      </View>
      <RefundModal
        modalOpen={refundModalOpen}
        setModalOpen={setRefundModalOpen}
        title={t('historyTransaction.refund')}
        handleAction={() => handleRefund(transactionData?.transactionGuid || '', refundReason)}
        reason={refundReason}
        setReason={setRefundReason}
        actionLabel={t('historyTransaction.refunding')}
      />
    </View>
  );
};

export default DetailInvoiceTablet;
