import React, { useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  FlatList,
  RefreshControl,
} from 'react-native';
import Colors from '../../../contants/Colors';
import { useTranslation } from 'react-i18next';
import HeaderScreen from '../../../components/HeaderScreen/HeaderScreen';
import ScanButton from '../../../assets/svg/ScanButton';
import { usePrintConfig } from '../../../hooks/usePrintConfig';
import { useGlobalStyles } from '../../../contants/GlobalStyles';
import PrintDevice from '../../../assets/svg/printDevice';
import { SafeAreaView } from 'react-native-safe-area-context';


const Printer = () => {
  const { t } = useTranslation();
  const GlobalStyles = useGlobalStyles();
  const {
    devices,
    scanning,
    printing,
    connecting,
    connectingDeviceId,
    selectedPrinter,
    isConnected,
    getListDevices,
    handleConnectPrinter,
    handleDisconnectPrinter,
    printTestReceipt,
    syncSavedPrinter
  } = usePrintConfig({ t });

  const refreshing = scanning;
  const onRefresh = () => {
    if (isConnected) {
syncSavedPrinter();
    } 
    else {
      if (!scanning) {
        getListDevices();
      }
    } 
  };

  const orderedDevices = useMemo(() => {
    if (!isConnected || !selectedPrinter?.inner_mac_address) {
      return devices;
    }
    const selectedId = selectedPrinter.inner_mac_address;
    return devices.filter(item => item.inner_mac_address === selectedId);
  }, [devices, isConnected, selectedPrinter]);

  const handleDevicePress = (device: any) => {
    const isSameDevice =
      selectedPrinter?.inner_mac_address === device.inner_mac_address;

    if (isConnected && isSameDevice) {
      Alert.alert(
        'Putuskan printer?',
        'Apakah Anda ingin memutuskan koneksi printer ini?',
        [
          { text: 'Batal', style: 'cancel' },
          { text: 'Putuskan', onPress: handleDisconnectPrinter },
        ],
      );
      return;
    }

    if (isConnected && !isSameDevice) {
      Alert.alert(
        'Ganti printer?',
        'Printer masih terhubung. Putuskan dan sambungkan ke printer ini?',
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Sambungkan',
            onPress: async () => {
              await handleDisconnectPrinter();
              handleConnectPrinter(device);
            },
          },
        ],
      );
      return;
    }

    handleConnectPrinter(device);
  };

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: Colors.tertiary,
    },
    headerWrapper: {
      paddingHorizontal: 12,
      paddingBottom: 10,
    },
    scrollContent: {
      paddingBottom: 40,
      paddingHorizontal: 12,
    },
    loadingContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    loadingText: {
      marginTop: 10,
      fontSize: 16,
      color: '#666',
    },
    listHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
    },
    listTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: Colors.black,
    },
    scanButton: {
      backgroundColor: Colors.primarybackground,
      borderRadius: 16,
      paddingVertical: 6,
      paddingHorizontal: 10,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    scanText: {
      color: Colors.primary,
      fontWeight: '600',
    },
    scanTextDisabled: {
      opacity: 0.4,
    },
    deviceRow: {
      backgroundColor: "#F5F5F5",
      borderRadius: 12,
      padding: 12,
      marginBottom: 10,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    deviceInfo: {
      flex: 1,
    },
    rowLeft: {
      flexDirection: 'row',
      gap: 16,
      alignItems: 'center',
      flex: 1,
    },
    rowRight: {
      width: 24,
      alignItems: 'flex-end',
    },
    deviceName: {
      color: Colors.black,
      fontSize: 14,
      fontWeight: '600',
    },
    deviceStatus: {
      marginTop: 4,
      color: Colors.primary,
      fontSize: 12,
      fontWeight: '600',
    },
    noDevicesText: {
      textAlign: 'center',
      color: '#777',
      fontStyle: 'italic',
      marginTop: 8,
    },
    fab: {
      position: 'absolute',
      right: 20,
      bottom: 24,
      backgroundColor: Colors.primary,
      borderRadius: 28,
      paddingHorizontal: 18,
      paddingVertical: 12,
      shadowColor: '#000',
      shadowOpacity: 0.2,
      shadowOffset: { width: 0, height: 4 },
      shadowRadius: 6,
      elevation: 4,
    },
    fabText: {
      color: 'white',
      fontWeight: '700',
      fontSize: 14,
    },
  });

  if (scanning && devices.length === 0) {
    return (
      <SafeAreaView style={GlobalStyles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>
            {t('printer.scanningLabel', {
              defaultValue: 'Memindai perangkat BLE...',
            })}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={GlobalStyles.container}>
      <HeaderScreen title="Printer" arrowgoBack />

      <FlatList
        data={orderedDevices}
        keyExtractor={(item: any, index: number) =>
          (item.inner_mac_address || `device-${index}`).toString()
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          backgroundColor: Colors.white,
          padding: 16,
          borderRadius: 16,
          flexGrow: 1,
        }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <Text style={styles.listTitle}>Daftar Perangkat</Text>
            {!isConnected && (
              <TouchableOpacity
                onPress={() => {
                  if (!scanning) {
                    getListDevices();
                  }
                }}
                disabled={scanning}
                style={styles.scanButton}
              >
                <Text
                  style={[styles.scanText, scanning && styles.scanTextDisabled]}
                >
                  {scanning
                    ? t('printer.scanningLabel', {
                        defaultValue: 'Memindai...',
                      })
                    : t('printer.scanAgain', {
                        defaultValue: 'Pindai Sekitar',
                      })}
                </Text>
                <ScanButton />
              </TouchableOpacity>
            )}
          </View>
        }
        ListEmptyComponent={
          !scanning ? (
            <Text style={styles.noDevicesText}>
              {t('printer.noDevicesFound', {
                defaultValue: 'Belum ada perangkat yang terdeteksi.',
              })}
            </Text>
          ) : null
        }
        renderItem={({ item: device, index }) => {
          const isSelected =
            selectedPrinter?.inner_mac_address === device.inner_mac_address;
          const isConnectingDevice =
            connecting && connectingDeviceId === device.inner_mac_address;

          return (
            <TouchableOpacity
              key={device.inner_mac_address || `device-${index}`}
              style={styles.deviceRow}
              onPress={() => handleDevicePress(device)}
              disabled={connecting}
            >
              <View style={styles.rowLeft}>
                {isConnected && isSelected && <PrintDevice />}
                <View style={styles.deviceInfo}>
                  <Text style={styles.deviceName}>
                    {device.device_name || 'Unknown Device'}
                  </Text>
                  {isConnected && isSelected && (
                    <Text style={styles.deviceStatus}>Terhubung</Text>
                  )}
                </View>
              </View>
              <View style={styles.rowRight}>
                {isConnectingDevice && (
                  <ActivityIndicator size="small" color={Colors.primary} />
                )}
              </View>
            </TouchableOpacity>
          );
        }}
        onEndReached={() => {
          if (!scanning && !isConnected && devices.length > 0) {
            getListDevices();
          }
        }}
        onEndReachedThreshold={0.6}
      />
      {isConnected && (
        <TouchableOpacity
          style={styles.fab}
          onPress={printTestReceipt}
          disabled={printing}
        >
          <Text style={styles.fabText}>
            {printing
              ? t('printer.printingLabel', {
                  defaultValue: 'Sedang mencetak...',
                })
              : t('printer.testPrintButton', {
                  defaultValue: 'Print Test Receipt',
                })}
          </Text>
        </TouchableOpacity>
      )}
    </SafeAreaView>
  );
};

export default Printer;
