import React, { useCallback, useState } from 'react'
import { Text, FlatList, TouchableOpacity, StyleSheet, TextInput, View, Platform, ScrollView, Animated } from 'react-native'
import DatePickerInput from '../../../../components/element/DatePickerInput/DatePickerInput';
import ModalStockItem from '../../../../components/Modal/ModalStockItem';
import Colors from '../../../../contants/Colors';
import { StockItem } from '../../../../redux/stockSlice';
import { Product } from '../../../../types/ProductInterface';
import { useTranslation } from 'react-i18next';
import { useGlobalStyles } from '../../../../contants/GlobalStyles';
import HeaderScreen from '../../../../components/HeaderScreen/HeaderScreen';
import { useReduxStock } from '../../../../redux/useReduxStock';
import { formattedPrice } from '../../../../utils/NumberFormat';
import { useNavigation, useRoute } from '@react-navigation/native';
import { formatDateTransaction } from '../../../../utils/FormatDate';
import { useStoreId } from '../../../../contexts/StoreIdContext';
import { postStockIn } from '../service/StockinService';
import ModalSuccess from '../../../../components/Modal/ModalSuccess';
import { useDispatch } from 'react-redux';
import { updateProductStock } from '../../../../redux/productSlice';
import productService from '../../../../database/productService/productService';
import { useCurrency } from '../../../../contexts/CurrencyContext';
import ButtonElement from '../../../../components/element/Button/Button';
import { RootStackParamList } from '../../../../navigation/RootParamList';
import { StackNavigationProp } from '@react-navigation/stack';
import { useKeyboard } from '../../../../hooks/useKeyboard';

const OverViewStock = () => {
    const route = useRoute();
    const params = route.params as { stockType?: string };
    const { t } = useTranslation();
    const GlobalStyles = useGlobalStyles();
    const { state: stockState, getTotalItems, clearStock, setStockType, updateStockReason, updateStockQuantity, removeFromStock, getStockItem, updateStockNotes, updateStockCost, updateDescription } = useReduxStock();
    const productDispatch = useDispatch();
    const { storeId } = useStoreId();
    const [modalOpen, setModalOpen] = useState(false);
    const [currentItemGuid, setCurrentItemGuid] = useState<string | null>(null);
    const [openModalSuccess, setOpenModalSuccess] = useState(false);
    const [loading, setLoading] = useState(false);
    const [selectedDate, setSelectedDate] = useState(new Date());
    const navigation = useNavigation<StackNavigationProp<RootStackParamList>>();
    const {currency} = useCurrency();
    const { animatedHeight } = useKeyboard();

    const formatDateForBackend = (date: Date): string => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        const seconds = String(date.getSeconds()).padStart(2, '0');
        const milliseconds = String(date.getMilliseconds()).padStart(3, '0');
        return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}.${milliseconds}000`;
    };

    const openEditModal = (item: any) => {
        setCurrentItemGuid(item.product.guid);
        setModalOpen(true);
    };

    const handleUpdateQuantity = (quantity: number) => {
        if (!currentItemGuid) return;
        updateStockQuantity(currentItemGuid, quantity);
    };

    const handleUpdateCost = (cost: number) => {
        if (!currentItemGuid) return;
        updateStockCost(currentItemGuid, cost);
    };

    const handleRemoveFromModal = () => {
        if (!currentItemGuid) return;
        removeFromStock(currentItemGuid);
    };

    const handleAddStockIn = async () => {
        setLoading(true);
        try {
            const payload = {
                date: formatDateForBackend(selectedDate),
                type: params?.stockType,
                description: stockState.description,
                storeId: storeId,
                details: stockState.stockItems.map(item => ({
                    productGuid: item.product.guid,
                    productName: item.product.name,
                    qty: item.quantity,
                    cost: item.cost || item.product.cost || 0,
                    expiryDate: item.expiryDate || '',
                    batchNumber: item.batchNumber || '',
                })),
            };
            await postStockIn(payload);
            
            // Update product stok in context and database without refetch
            for (const item of stockState.stockItems) {
                // Update ProductContext
                productDispatch(
                    updateProductStock({ guid: item.product.guid, stokDelta: item.quantity }),
                );
                
                // Update database
                const currentStok = item.product.stok || 0;
                await productService.updateProductStock(
                    item.product.id,
                    currentStok + item.quantity,
                );
            }
            
            clearStock();
            setOpenModalSuccess(true);
        } catch (error) {
            console.error('Error adding stock in:', error);
        } finally {
            setLoading(false);
        }
    }

    const handleBackToStockMain = () => {
        setOpenModalSuccess(false);
        navigation.reset({
            index: 0,
            routes: [
                {
                    name: 'Main',
                    params: {
                        screen: 'HomeTab',
                        params: {
                            screen: 'Stock',
                        },
                    },
                },
            ],
        });
    };

    const renderStockItem = useCallback(({ item }: { item: StockItem }) => {
        const product = item.product;
        const displayCost = item.cost ?? product.cost ?? 0;
        return (
            <View style={styles.itemContainer}>
                <View style={{ flex: 1 }}>
                    <Text style={[GlobalStyles.h4, { fontWeight: 600 }]}>{product.name}</Text>
                    <Text style={[GlobalStyles.h5, { color: '#666', fontWeight: "400" }]}>{formattedPrice(currency, displayCost)}</Text>
                </View>
                <View style={{ alignItems: 'center', justifyContent: 'center', gap: 34, flexDirection: 'row' }}>
                    <View style={{
                        backgroundColor: Colors.tertiary,
                        borderRadius: 50,
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                    }}>
                        <Text style={[GlobalStyles.h4, { fontWeight: '400', color: Colors.primary }]}>+ {item.quantity}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                        <TouchableOpacity style={[styles.editButton]} onPress={() => openEditModal(item)}>
                            <Text style={[GlobalStyles.h5, { color: Colors.primary, fontWeight: '400', textDecorationLine: 'underline' }]}>Edit</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => removeFromStock(product.guid)}>
                            <Text style={styles.removeButtonText}>×</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        )
    }, [removeFromStock, GlobalStyles, openEditModal, currency]);

    return (
        <View style={[GlobalStyles.container]}> 
            <HeaderScreen title={t("stockInOut.overviewStockIn")} arrowgoBack />
            <ScrollView 
                style={{ flex: 1 }} 
                contentContainerStyle={{ gap: 12, flexGrow: 1 }}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="always"
            >
                <View style={[GlobalStyles.innerContainer, { flex: 1 }]}>
                    <FlatList
                        showsVerticalScrollIndicator={false}
                        data={stockState.stockItems}
                        keyExtractor={(it) => it.product.guid}
                        renderItem={renderStockItem}
                        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
                    />
                </View>
                <View style={[GlobalStyles.innerContainer, { flex: 0 }]}>
                    <View style={styles.row}>
                        <Text style={[GlobalStyles.h4, { fontWeight: '400' }]}>{t('global.totalItems')}</Text>
                        <Text style={[GlobalStyles.h4, { fontWeight: '600' }]}>{getTotalItems()}</Text>
                    </View>
                    <View style={styles.row}>
                        <Text style={[GlobalStyles.h4, { fontWeight: '400' }]}>{t('global.totalQty')}</Text>
                        <Text style={[GlobalStyles.h4, { fontWeight: '600' }]}>{stockState.stockItems.reduce((sum, item) => sum + item.quantity, 0)}</Text>
                    </View>
                    <View style={styles.row}>
                        <Text style={[GlobalStyles.h4, { fontWeight: '400' }]}>{t('global.totalCost')}</Text>
                        <Text style={[GlobalStyles.h4, { fontWeight: '600' }]}>{formattedPrice(currency, stockState.stockItems.reduce((sum, item) => sum + ((item.cost || item.product.cost || 0) * item.quantity), 0))}</Text>
                    </View>
                </View>
                <View style={[GlobalStyles.innerContainer, { flex: 0 }]}>
                    <DatePickerInput
                        label={t('global.date')}
                        value={selectedDate}
                        onChange={(date) => setSelectedDate(date)}
                        mode="datetime"
                        customStyle={{ marginBottom: 16 }}
                    />
                    <Text style={[GlobalStyles.h4, { fontWeight: '400', marginBottom: 8 }]}>{t('global.description')}</Text>
                    <TextInput
                        multiline
                        numberOfLines={4}
                        placeholder={t('stockInOut.addDescriptionStockIn')}
                        value={stockState.description}
                        onChangeText={updateDescription}
                        style={{
                            height: 100,
                            textAlignVertical: 'top',
                            padding: 12,
                            borderColor: '#E3E3E3',
                            borderWidth: 1,
                            borderRadius: 16,
                            backgroundColor: '#FFF',
                        }}
                    />
                    <ButtonElement
                        loading={loading}
                        label={t('stockInOut.addStockIn')}
                        type="primary"
                        onPress={handleAddStockIn}
                        customStyle={{ marginTop: 16, marginBottom: 0 }}
                    />
                </View>
            </ScrollView>
            <Animated.View style={{ height: animatedHeight }} />
            <ModalStockItem
                modalStockOpen={modalOpen}
                setModalStockOpen={setModalOpen}
                currentItem={null}
                stockItem={currentItemGuid ? getStockItem(currentItemGuid) || null : null}
                onUpdateQuantity={handleUpdateQuantity}
                onUpdateCost={handleUpdateCost}
                onRemove={handleRemoveFromModal}
                stockType={stockState.stockType}
            />
            <ModalSuccess 
                open={openModalSuccess}
                onClose={() => setOpenModalSuccess(false)}
                onBackPress={handleBackToStockMain}
            />
        </View>
    )
}

export default OverViewStock

const styles = StyleSheet.create({
    itemContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12,
        paddingHorizontal: 8,
        borderBottomWidth: 1,
        borderBottomColor: '#E3E3E3',
        backgroundColor: '#fff',
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
        // width: '100%',
        // backgroundColor: 'red',
    },
    //   removeButton: {
    //     width: 36,
    //     height: 36,
    //     borderRadius: 18,
    //     backgroundColor: '#FEECEC',
    //     justifyContent: 'center',
    //     alignItems: 'center',
    //   },
    removeButtonText: {
        color: '#D20F0F',
        fontWeight: '400',
        fontSize: 24,
    },
    editButton: {
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 12,
    },
});