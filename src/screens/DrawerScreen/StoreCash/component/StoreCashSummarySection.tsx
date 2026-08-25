import React from 'react';
import { View, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import StoreCashIcon from '../../../../assets/svg/drawerMenuIcon/StoreCashIcon';
import { GlobalStyles } from '../../../../contants/GlobalStyles';
import Colors from '../../../../contants/Colors';
import { CashStoreSummary } from '../../../../types/CashStoreInterface';
import ButtonElement from '../../../../components/element/Button/Button';
import FilterIcon from '../../../../assets/svg/FilterIcon';

interface StoreCashSummarySectionProps {
  summary?: CashStoreSummary | null;
  formatCurrency: (value: number | string | undefined | null) => string;
  filterLabel: string;
  setFilterModalOpen: (value: React.SetStateAction<boolean>) => void
}

const StoreCashSummarySection: React.FC<StoreCashSummarySectionProps> = ({
  summary,
  formatCurrency,
  filterLabel,
  setFilterModalOpen
}) => {
  const { t } = useTranslation();

  return (
    <View
      style={{
        paddingVertical: 16,
        paddingHorizontal: 10,
        backgroundColor: 'white',
        borderRadius: 10,
      }}
    >
      <View style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        // alignContent: 'flex-start',
        alignItems: 'flex-start',
        // backgroundColor: 'yellow'
      }}>
      <View
        style={{
          flexDirection: 'row',
          padding: 16,
          gap: 16,
        }}
      >
        <StoreCashIcon width={48} height={48} />
        <View>
          <Text
            style={[
              GlobalStyles.h3,
              {
                fontFamily: 'Poppins-Regular',
                color: '#737373',
              },
            ]}
          >
            {t('cashStore.summaryBalanceTitle')}
          </Text>
          <Text style={GlobalStyles.h3}>{formatCurrency(summary?.saldoTerakhir)}</Text>
        </View>
      </View>

       <ButtonElement
                type="outline"
                label={filterLabel}
                onPress={() => setFilterModalOpen(true)}
                icon={<FilterIcon width={14} height={14} />}
                customStyle={{ marginBottom: 0, alignSelf: 'center' }}
              />
      </View>

      <View
        style={{
          flexDirection: 'column',
          gap: 6,
        }}
      >
        <View
          style={{
            backgroundColor: '#F5F5F5',
            padding: 16,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderRadius: 10,
          }}
        >
          <Text
            style={[
              GlobalStyles.h4,
              {
                color: '#737373',
                fontFamily: 'Poppins-Regular',
              },
            ]}
          >
            {t('cashStore.summaryTotalIncome')}
          </Text>
          <Text
            style={[
              GlobalStyles.h4,
              {
                color: Colors.green,
              },
            ]}
          >
            + {formatCurrency(summary?.totalDebit)}
          </Text>
        </View>

        <View
          style={{
            backgroundColor: '#F5F5F5',
            padding: 16,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderRadius: 10,
          }}
        >
          <Text
            style={[
              GlobalStyles.h4,
              {
                color: '#737373',
                fontFamily: 'Poppins-Regular',
              },
            ]}
          >
            {t('cashStore.summaryTotalExpense')}
          </Text>
          <Text
            style={[
              GlobalStyles.h4,
              {
                color: Colors.red,
              },
            ]}
          >
            - {formatCurrency(summary?.totalKredit)}
          </Text>
        </View>
      </View>
    </View>
  );
};

export default StoreCashSummarySection;
