import React from 'react';
import { View, Text, StyleSheet, Switch, TouchableOpacity } from 'react-native';
import { NonCollapsible } from '../../../../components/Collapse/NonCollapsible';
import Colors from '../../../../contants/Colors';

interface SettingsGeneralSectionProps {
  title: string;
  icon: React.ReactNode;
  offlineModeLabel: string;
  statusOnLabel: string;
  statusOffLabel: string;
  fontSizeLabel: string;
  changeLanguageLabel: string;
  selectedFontLabel: string;
  selectedLanguageLabel: string;
  isOfflineMode: boolean;
  offlineModeLoading: boolean;
  onToggleOfflineMode: () => void;
  onPressFontSize: () => void;
  onPressLanguage: () => void;
  textStyle?: any;
}

const SettingsGeneralSection: React.FC<SettingsGeneralSectionProps> = ({
  title,
  icon,
  offlineModeLabel,
  statusOnLabel,
  statusOffLabel,
  fontSizeLabel,
  changeLanguageLabel,
  selectedFontLabel,
  selectedLanguageLabel,
  isOfflineMode,
  offlineModeLoading,
  onToggleOfflineMode,
  onPressFontSize,
  onPressLanguage,
  textStyle,
}) => {
  return (
    <View style={styles.containerCollaps}>
      <NonCollapsible title={title} icon={icon} defaultOpen>
        <View style={[styles.summaryItem, styles.summaryRow]}> 
          <Text style={[textStyle, styles.summaryText]}>{offlineModeLabel}</Text>
          <View style={styles.switchWrap}>
            <View style={styles.segmentWrap}>
              <TouchableOpacity
                activeOpacity={0.7}
                disabled={offlineModeLoading}
                onPress={() => {
                  if (offlineModeLoading) return;
                  if (!isOfflineMode) onToggleOfflineMode();
                }}
                style={[
                  styles.segmentBtn,
                  isOfflineMode && styles.segmentBtnActive,
                ]}
              >
                <Text style={[
                  styles.segmentText,
                  isOfflineMode && styles.segmentTextActive,
                  textStyle,
                ]}>{statusOnLabel}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.7}
                disabled={offlineModeLoading}
                onPress={() => {
                  if (offlineModeLoading) return;
                  if (isOfflineMode) onToggleOfflineMode();
                }}
                style={[
                  styles.segmentBtn,
                  !isOfflineMode && styles.segmentBtnActive,
                ]}
              >
                <Text style={[
                  styles.segmentText,
                  !isOfflineMode && styles.segmentTextActive,
                  textStyle,
                ]}>{statusOffLabel}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* <View style={[styles.summaryItem, styles.optionRow]}> 
          <Text style={[textStyle, styles.optionLabel]}>{fontSizeLabel}</Text>
          <TouchableOpacity
            style={styles.inlinePickerButton}
            onPress={onPressFontSize}
            activeOpacity={0.7}
          >
            <Text style={[textStyle, styles.inlinePickerValue]}>{selectedFontLabel}</Text>
          </TouchableOpacity>
        </View> */}

        {/* <View style={[styles.summaryItem, styles.optionRow]}> 
          <Text style={[textStyle, styles.optionLabel]}>{changeLanguageLabel}</Text>
          <TouchableOpacity
            style={styles.inlinePickerButton}
            onPress={onPressLanguage}
            activeOpacity={0.7}
          >
            <Text style={[textStyle, styles.inlinePickerValue]}>{selectedLanguageLabel}</Text>
          </TouchableOpacity>
        </View> */}
      </NonCollapsible>
    </View>
  );
};

export default React.memo(SettingsGeneralSection);

const styles = StyleSheet.create({
  containerCollaps: {
    paddingHorizontal: 10,
    paddingVertical: 16,
    backgroundColor: 'white',
    borderRadius: 16,
  },
  summaryItem: {
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryText: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    color: '#575757',
  },
  switchWrap: {
    flexDirection: 'row',
    borderColor: '#E5E5E5',
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    gap: 10,
    // marginRight: 16,
    alignSelf: 'flex-end',
    // paddingHorizontal: 8,
  },
  switchLabel: {
    color: 'black',
    fontSize: 14,
  },
  switchLabelActive: {
    color: Colors.primary,
    fontSize: 14,
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 4,
  },
  segmentBtn: {
    // flex: 1,
    width: 80,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
  },
  segmentBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  segmentText: {
    fontSize: 13,
    color: '#6B7280',
  },
  segmentTextActive: {
    color: Colors.primary,
    fontFamily: 'Inter-SemiBold',
  },
  optionRow: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  optionLabel: {
    color: '#575757',
  },
  inlinePickerButton: {
    minWidth: 120,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  inlinePickerValue: {
    color: '#222222',
    textAlign: 'right',
  },
});
