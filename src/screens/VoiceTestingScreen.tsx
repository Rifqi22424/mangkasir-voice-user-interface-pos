import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  Share,
} from 'react-native';
import VoiceIndicator from '../components/VoiceIndicator';
import VoiceButton from '../components/VoiceButton';
import { useVoiceInput } from '../hooks/useVoiceInput';
import { useSelector } from 'react-redux';
import type { RootState } from '../redux/store';
import type { DiscountOption } from '../utils/parsePaymentMethod';
import type { ParsedVoiceCommand } from '../utils/parseIntent';
import {
  runVoiceInteraction,
  type LayoutMode,
  type MobileStage,
  type TabletStage,
  type VoiceInteractionMode,
  type VoiceTestMode,
  visibleModulesForStage,
} from '../utils/voiceInteraction';
import {
  runAllTests,
  runAllTestsWithoutLevenshtein,
  formatResultsAsTable,
  type TestCaseResult,
  type TestRunSummary,
} from '../utils/voiceTestRunner';
import Colors from '../contants/Colors';
type VoiceTestModeConfig = {
  label: string;
  hint: string;
  placeholder: string;
  sample: string;
  productNames?: string[];
  discountOptions?: DiscountOption[];
};

const DEFAULT_PRODUCT_NAMES = [
  'Baso Halus',
  'Baso Urat',
  'Baso Telur',
  'Baso Jumbo',
  'Mi',
  'Mi Kuning',
  'Bihun',
  'Pangsit',
  'Saus',
  'Krupuk',
  'Sambel',
  'Tetelan',
];

const PAYMENT_DISCOUNT_OPTIONS: DiscountOption[] = [
  { key: '110', value: 'Lebaran - 11%' },
  { key: '35', value: 'hari raya - 5%' },
  { key: '85', value: 'member - 3%' },
  { key: '121', value: 'akhir bulan - 7%' },
  { key: '42', value: 'khusus - 10%' },
];

const CUSTOMER_NAMES: string[] = [
  'Ahmad',
  'Budi',
  'Andi',
  'Joko',
  'Agus',
  'Siti',
  'Dewi',
  'Ayu',
  'Rina',
  'Fitri',
];


const MOBILE_STAGE_CONFIG: Record<MobileStage, VoiceTestModeConfig> = {
  product_customer: {
    label: 'Produk + Customer',
    hint: 'Mode aman: kelola produk atau pilih pelanggan.',
    placeholder: 'Tambah ayam goreng 2',
    sample: 'Tambah ayam goreng 2',
    productNames: DEFAULT_PRODUCT_NAMES,
  },
  payment_method: {
    label: 'Payment',
    hint: 'Mode aman: ganti metode, diskon, atau nominal pembayaran.',
    placeholder: 'Bayar qris',
    sample: 'Bayar qris',
    discountOptions: PAYMENT_DISCOUNT_OPTIONS,
  },
  post_payment: {
    label: 'Post payment',
    hint: 'Mode aman: cetak, bagikan, batalkan, atau selesai.',
    placeholder: 'Cetak struk',
    sample: 'Cetak struk',
  },
};

const TABLET_STAGE_CONFIG: Record<TabletStage, VoiceTestModeConfig> = {
  main: {
    label: 'Main (Produk + Customer + Payment)',
    hint: 'Mode aman: produk, pelanggan, atau pembayaran di satu halaman.',
    placeholder: 'Pilih pelanggan Budi',
    sample: 'Pilih pelanggan Budi',
    productNames: DEFAULT_PRODUCT_NAMES,
    discountOptions: PAYMENT_DISCOUNT_OPTIONS,
  },
  post_payment: {
    label: 'Post payment',
    hint: 'Mode aman: cetak, bagikan, batalkan, atau selesai.',
    placeholder: 'Cetak struk',
    sample: 'Cetak struk',
  },
};


const VoiceTestingScreen = () => {
  const [interactionMode, setInteractionMode] = useState<VoiceInteractionMode>('safety');
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('mobile');
  const [mobileStage, setMobileStage] = useState<MobileStage>('product_customer');
  const [tabletStage, setTabletStage] = useState<TabletStage>('main');
  const [activeModule, setActiveModule] = useState<VoiceTestMode>('product_selection');
  const [lastCommands, setLastCommands] = useState<ParsedVoiceCommand[]>([]);
  const [lastMessage, setLastMessage] = useState('Belum ada hasil');
  const [input, setInput] = useState('');
  const [log, setLog] = useState<string[]>([]);
  const [testSummary, setTestSummary] = useState<TestRunSummary | null>(null);
  const [testRunning, setTestRunning] = useState(false);
  const [testFilter, setTestFilter] = useState<'all' | 'Valid' | 'Gagal'>('all');
  const [showTestPanel, setShowTestPanel] = useState(false);
  const products = useSelector((s: RootState) => s.product.products);
  // const { fetchProducts } = useFetchProducts();

  const productNames = useMemo(() => {
    // const names = products
    //   .map(product => product?.name?.trim())
    //   .filter((name): name is string => Boolean(name));

    // if (names.length === 0) {
      return DEFAULT_PRODUCT_NAMES;
    // }

    // return Array.from(new Set(names));
  }, [products]);

  const { isListening, partialText, start, stop } = useVoiceInput({
    locale: 'id-ID',
    onResult: text => {
      setInput(text);
    },
    onError: message => {
      setLastMessage(`Voice error: ${message}`);
      setLog(prev => [`[voice error] ${message}`, ...prev].slice(0, 18));
    },
  });

  const stageMode = layoutMode === 'tablet' ? tabletStage : mobileStage;
  const activeConfig = useMemo(() => {
    if (layoutMode === 'tablet') return TABLET_STAGE_CONFIG[tabletStage];
    return MOBILE_STAGE_CONFIG[mobileStage];
  }, [layoutMode, mobileStage, tabletStage]);

  const visibleModules = useMemo(
    () => visibleModulesForStage(layoutMode, stageMode),
    [layoutMode, stageMode],
  );

  // useEffect(() => {
  //   fetchProducts();
  // }, []);


  useEffect(() => {
    setInput(activeConfig.sample);
  }, [activeConfig]);

  useEffect(() => {
    if (layoutMode === 'tablet') {
      setTabletStage('main');
      setActiveModule('product_selection');
    } else {
      setMobileStage('product_customer');
      setActiveModule('product_selection');
    }
  }, [layoutMode]);

  useEffect(() => {
    if (!visibleModules.includes(activeModule)) {
      const fallback = visibleModules[0] ?? 'product_selection';
      setActiveModule(fallback);
    }
  }, [activeModule, visibleModules]);

  const handleTest = () => {
    setLastCommands([]);

    const result = runVoiceInteraction({
      input,
      layout: layoutMode,
      interactionMode,
      stage: stageMode,
      activeModule,
      productNames,
      discountOptions: PAYMENT_DISCOUNT_OPTIONS,
      customerNames: CUSTOMER_NAMES,
      useLevenshtein: true
    });

    const commandsSummary = result.commands.length > 0
      ? result.commands.map(cmd => `${cmd.intent}${Object.keys(cmd.slots || {}).length ? `(${JSON.stringify(cmd.slots)})` : ''}`).join(', ')
      : 'no intent';

    if (result.stageChanged) {
      if (layoutMode === 'tablet') {
        setTabletStage(result.nextStage as TabletStage);
      } else {
        setMobileStage(result.nextStage as MobileStage);
      }
    }

    if (result.moduleChanged) {
      setActiveModule(result.nextModule as VoiceTestMode);
    }

    setLastMessage(result.message);
    setLastCommands(result.commands);
    setLog(prev => [
      `> ${input}`,
      `mode=${interactionMode} layout=${layoutMode} stage=${stageMode} -> ${result.nextStage}`,
      `intent: ${commandsSummary}${result.message ? ` | ${result.message}` : ''}`,
      ...prev,
    ].slice(0, 18));
  };

  const handleRunAllTests = () => {
    setTestRunning(true);
    setTimeout(() => {
      const summary = runAllTests(productNames, CUSTOMER_NAMES, PAYMENT_DISCOUNT_OPTIONS);
      setTestSummary(summary);
      setTestRunning(false);
      setShowTestPanel(true);
    }, 50);
  };

  const handleRunAllTestsNoLS = () => {
    setTestRunning(true);
    setTimeout(() => {
      const summary = runAllTestsWithoutLevenshtein(productNames, CUSTOMER_NAMES, PAYMENT_DISCOUNT_OPTIONS);
      setTestSummary(summary);
      setTestRunning(false);
      setShowTestPanel(true);
    }, 50);
  };

  const handleCopyResults = () => {
    if (!testSummary) return;
    const tableText = formatResultsAsTable(testSummary);
    Share.share({
      message: tableText,
      title: 'Hasil Pengujian Voice',
    }).catch(() => {
      Alert.alert('Gagal', 'Tidak dapat membagikan hasil.');
    }); 
  };

  const filteredResults = useMemo(() => {
    if (!testSummary) return [];
    if (testFilter === 'all') return testSummary.results;
    return testSummary.results.filter(r => r.status === testFilter);
  }, [testSummary, testFilter]);

  const outputText = lastCommands.length > 0
    ? lastCommands.map(cmd => `${cmd.intent} - ${JSON.stringify(cmd.slots)}`).join(' | ')
    : lastMessage;

  return (
    <ScrollView style={styles.container} 
    showsVerticalScrollIndicator={false}
  >
      <Text style={styles.title}>Voice parser sandbox</Text>
      {/* <Text style={styles.title}>{products.join(", ")}</Text> */}
      <Text style={styles.subtitle}>{activeConfig.hint}</Text>

      <View style={styles.toggleRow}>
        <Text style={styles.toggleLabel}>Mode</Text>
        <View style={styles.toggleGroup}>
          {(['safety', 'eager'] as VoiceInteractionMode[]).map(mode => {
            const active = mode === interactionMode;
            return (
              <TouchableOpacity
                key={mode}
                style={[styles.toggleChip, active && styles.toggleChipActive]}
                onPress={() => setInteractionMode(mode)}
              >
                <Text style={[styles.toggleChipText, active && styles.toggleChipTextActive]}>
                  {mode === 'safety' ? 'Safety' : 'Eager'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.toggleRow}>
        <Text style={styles.toggleLabel}>Layout</Text>
        <View style={styles.toggleGroup}>
          {(['mobile', 'tablet'] as LayoutMode[]).map(mode => {
            const active = mode === layoutMode;
            return (
              <TouchableOpacity
                key={mode}
                style={[styles.toggleChip, active && styles.toggleChipActive]}
                onPress={() => setLayoutMode(mode)}
              >
                <Text style={[styles.toggleChipText, active && styles.toggleChipTextActive]}>
                  {mode === 'mobile' ? 'Mobile' : 'Tablet'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.modeRow}>
        {(layoutMode === 'tablet'
          ? (Object.keys(TABLET_STAGE_CONFIG) as TabletStage[])
          : (Object.keys(MOBILE_STAGE_CONFIG) as MobileStage[])
        ).map(stage => {
          const isActive = stage === stageMode;
          const label = layoutMode === 'tablet'
            ? TABLET_STAGE_CONFIG[stage as TabletStage].label
            : MOBILE_STAGE_CONFIG[stage as MobileStage].label;
          return (
            <TouchableOpacity
              key={stage}
              style={[styles.modeChip, isActive && styles.modeChipActive]}
              onPress={() => {
                if (layoutMode === 'tablet') {
                  setTabletStage(stage as TabletStage);
                } else {
                  setMobileStage(stage as MobileStage);
                }
              }}
            >
              <Text style={[styles.modeChipText, isActive && styles.modeChipTextActive]}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <VoiceIndicator
        status={isListening ? 'listening' : 'idle'}
        message={`Active: ${activeConfig.label} | Module: ${activeModule} | Mode: ${interactionMode} | Layout: ${layoutMode}`}
      />

      <View style={styles.stateCard}>
        <Text style={styles.stateTitle}>Current state</Text>
        <Text style={styles.stateLine}>{`Layout: ${layoutMode}`}</Text>
        <Text style={styles.stateLine}>{`Mode: ${interactionMode}`}</Text>
        <Text style={styles.stateLine}>{`Stage: ${stageMode}`}</Text>
        <Text style={styles.stateLine}>{`Module: ${activeModule}`}</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.modeRow}>
        {visibleModules.map(module => {
          const isActive = module === activeModule;
          const label = module
            .replace('_selection', '')
            .replace('_method', '')
            .replace('_', ' ');
          return (
            <TouchableOpacity
              key={module}
              style={[styles.modeChip, isActive && styles.modeChipActive]}
              onPress={() => setActiveModule(module)}
            >
              <Text style={[styles.modeChipText, isActive && styles.modeChipTextActive]}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <TextInput
        style={styles.input}
        value={isListening && partialText ? partialText : input}
        onChangeText={setInput}
        placeholder={activeConfig.placeholder}
        editable={!isListening}
      />

      <View style={styles.actionRow}>
        <VoiceButton label={isListening ? 'Stop' : 'Mic'} onPress={isListening ? stop : start} />
        <VoiceButton label="Test" onPress={handleTest} />
        <TouchableOpacity style={styles.sampleButton} onPress={() => setInput(activeConfig.sample)}>
          <Text style={styles.sampleButtonText}>Load sample</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.resultLabel}>Result</Text>
      <Text style={styles.result}>{outputText}</Text>

      <Text style={styles.resultLabel}>Interaction log</Text>
      <View style={styles.logBox}>
        {log.length === 0 ? (
          <Text style={styles.logEmpty}>Belum ada interaksi.</Text>
        ) : (
          log.map((line, idx) => (
            <Text key={`${line}-${idx}`} style={styles.logLine}>{line}</Text>
          ))
        )}
      </View>

      {/* ── 100 Test Cases Panel ── */}
      <View style={styles.testSection}>
        <View style={styles.testButtonRow}>
          <TouchableOpacity
            style={[styles.runAllButton, styles.runAllButtonHalf]}
            onPress={handleRunAllTests}
            disabled={testRunning}
          >
            <Text style={styles.runAllButtonText}>
              {testRunning ? 'Running...' : 'Run with LS'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.runAllButtonNoLS, styles.runAllButtonHalf]}
            onPress={handleRunAllTestsNoLS}
            disabled={testRunning}
          >
            <Text style={styles.runAllButtonText}>
              {testRunning ? 'Running...' : 'Run without LS'}
            </Text>
          </TouchableOpacity>
        </View>
          {/* </Text> */}
        {/* </TouchableOpacity> */}

        {testSummary && (
          <>
            {/* Summary Card */}
            <View style={styles.summaryCard}>
              <Text style={styles.summaryTitle}>Hasil Pengujian 100 Skenario</Text>

              <View style={styles.summaryRow}>
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryValue}>{testSummary.levenshteinSuccessRate}%</Text>
                  <Text style={styles.summaryLabel}>Success Rate Levenshtein</Text>
                  <Text style={styles.summarySub}>{testSummary.levenshteinCorrect}/{testSummary.levenshteinTests} benar</Text>
                </View>
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryValue}>{testSummary.nlpSuccessRate}%</Text>
                  <Text style={styles.summaryLabel}>NLP Success Rate (WER)</Text>
                  <Text style={styles.summarySub}>{testSummary.nlpCorrect}/{testSummary.nlpTests} benar</Text>
                </View>
              </View>

              <View style={styles.summaryRow}>
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryValue}>{testSummary.intentSuccessRate}%</Text>
                  <Text style={styles.summaryLabel}>Intent Accuracy</Text>
                  <Text style={styles.summarySub}>{testSummary.intentCorrect}/{testSummary.totalTests} benar</Text>
                </View>
                <View style={styles.summaryItem}>
                  <Text style={[styles.summaryValue, { color: testSummary.overallSuccessRate >= 80 ? '#059669' : testSummary.overallSuccessRate >= 60 ? '#D97706' : '#DC2626' }]}>
                    {testSummary.overallSuccessRate}%
                  </Text>
                  <Text style={styles.summaryLabel}>Overall Success</Text>
                  <Text style={styles.summarySub}>{testSummary.overallValid}/{testSummary.totalTests} valid penuh</Text>
                </View>
              </View>

              <TouchableOpacity style={styles.copyButton} onPress={handleCopyResults}>
                <Text style={styles.copyButtonText}>Copy Hasil (TSV Table)</Text>
              </TouchableOpacity>
            </View>

            {/* Filter Chips */}
            <View style={styles.filterRow}>
              <Text style={styles.filterLabel}>Filter:</Text>
              {(['all', 'Valid', 'Gagal'] as const).map(f => {
                const active = f === testFilter;
                const counts = {
                  all: testSummary.totalTests,
                  Valid: testSummary.overallValid,
                  Gagal: testSummary.totalTests - testSummary.overallValid,
                };
                return (
                  <TouchableOpacity
                    key={f}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                    onPress={() => setTestFilter(f)}
                  >
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                      {f} ({counts[f]})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Results Table */}
            <ScrollView horizontal showsHorizontalScrollIndicator={true} style={styles.tableScrollH}>
              <View>
                {/* Table Header */}
                <View style={styles.tableHeaderRow}>
                  <Text style={[styles.tableCell, styles.tableHeaderCell, styles.cellNo]}>No</Text>
                  <Text style={[styles.tableCell, styles.tableHeaderCell, styles.cellInput]}>Teks Mentah (STT Error)</Text>
                  <Text style={[styles.tableCell, styles.tableHeaderCell, styles.cellTarget]}>Target Database</Text>
                  <Text style={[styles.tableCell, styles.tableHeaderCell, styles.cellNlp]}>Hasil NLP</Text>
                  <Text style={[styles.tableCell, styles.tableHeaderCell, styles.cellLs]}>Koreksi Levenshtein</Text>
                  <Text style={[styles.tableCell, styles.tableHeaderCell, styles.cellStatus]}>Status</Text>
                </View>

                {/* Table Body */}
                {filteredResults.map((r, idx) => {
                  const tc = r.testCase;
                  const isSuccess = r.status === 'Valid';
                  const isFail = r.status === 'Gagal';

                  const targetParts: string[] = [];
                  if (tc.expected.productName) targetParts.push(`P: ${tc.expected.productName}`);
                  if (tc.expected.customerName) targetParts.push(`C: ${tc.expected.customerName}`);
                  if (tc.expected.paymentMethod) targetParts.push(`M: ${tc.expected.paymentMethod}`);
                  if (tc.expected.label) targetParts.push(`D: ${tc.expected.label}`);

                  const nlpParts: string[] = [];
                  if (r.nlp.type === 'qty' && r.nlp.actualValue != null) {
                    nlpParts.push(`Qty=${r.nlp.actualValue}`);
                  } else if (r.nlp.type === 'amount' && r.nlp.actualValue != null) {
                    nlpParts.push(`Nom=${r.nlp.actualValue}`);
                  } else if (r.nlp.type !== 'none') {
                    nlpParts.push(`FAIL`);
                  }

                  const lsParts: string[] = [];
                  if (r.levenshtein.type !== 'none') {
                    lsParts.push(r.levenshtein.actualMatch ?? '?');
                    if (r.levenshtein.distance != null) lsParts.push(`(d=${r.levenshtein.distance})`);
                  }

                  return (
                    <View
                      key={tc.id}
                      style={[
                        styles.tableRow,
                        isSuccess && styles.tableRowSuccess,
                        isFail && styles.tableRowFail,
                      ]}
                    >
                      <Text style={[styles.tableCell, styles.cellNo]}>{tc.id}</Text>
                      <Text style={[styles.tableCell, styles.cellInput]} numberOfLines={3}>{tc.rawInput}</Text>
                      <Text style={[styles.tableCell, styles.cellTarget]}>{targetParts.join('; ') || '-'}</Text>
                      <Text style={[styles.tableCell, styles.cellNlp]}>{nlpParts.join('; ') || '-'}</Text>
                      <Text style={[styles.tableCell, styles.cellLs]}>{lsParts.join(' ') || '-'}</Text>
                      <Text style={[
                        styles.tableCell,
                        styles.cellStatus,
                        isSuccess && styles.statusSuccess,
                        isFail && styles.statusFail,
                      ]}>
                        {isSuccess ? '✅ Valid' : isFail ? '❌ Gagal' : '⚠️ Partial'}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </ScrollView>

            {/* Legend */}
            <View style={styles.legendBox}>
              <Text style={styles.legendTitle}>Keterangan:</Text>
              <Text style={styles.legendText}>• Levenshtein Distance: koreksi ejaan STT → katalog database (Produk, Customer, Metode Bayar, Diskon)</Text>
              <Text style={styles.legendText}>• NLP: ekstraksi kuantitas (Qty) & nominal uang (Nom) dari teks bahasa Indonesia</Text>
              <Text style={styles.legendText}>• d = jarak Levenshtein (semakin kecil semakin mirip)</Text>
              <Text style={styles.legendText}>• P = Produk, C = Customer, M = Metode Bayar, D = Diskon</Text>
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    gap: 12,
    backgroundColor: Colors.tertiary
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
  },
  subtitle: {
    fontSize: 13,
    color: '#6B7280',
  },
  stateCard: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    padding: 12,
  },
  stateTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 6,
  },
  stateLine: {
    fontSize: 12,
    color: '#374151',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  toggleLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    width: 60,
  },
  toggleGroup: {
    flexDirection: 'row',
    gap: 8,
  },
  toggleChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  toggleChipActive: {
    backgroundColor: '#111827',
    borderColor: '#111827',
  },
  toggleChipText: {
    fontSize: 12,
    color: '#374151',
    fontWeight: '600',
  },
  toggleChipTextActive: {
    color: '#FFFFFF',
  },
  modeRow: {
    marginTop: 4,
  },
  modeChip: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginRight: 8,
  },
  modeChipActive: {
    backgroundColor: '#111827',
    borderColor: '#111827',
  },
  modeChipText: {
    fontSize: 13,
    color: '#374151',
    fontWeight: '600',
  },
  modeChipTextActive: {
    color: '#FFFFFF',
  },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    padding: 10,
    backgroundColor: '#FFFFFF',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sampleButton: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#E5E7EB',
  },
  sampleButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#111827',
  },
  resultLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#374151',
  },
  result: {
    fontSize: 13,
    color: '#111827',
    lineHeight: 20,
  },
  logBox: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    padding: 10,
    backgroundColor: '#FFFFFF',
    minHeight: 120,
  },
  logLine: {
    fontSize: 12,
    color: '#111827',
    lineHeight: 18,
  },
  logEmpty: {
    fontSize: 12,
    color: '#6B7280',
  },
  // ── Test Panel Styles ──
  testSection: {
    marginTop: 8,
    gap: 12,
    paddingBottom: 40,
  },
  testButtonRow: {
    flexDirection: 'row',
    gap: 10,
  },
  runAllButton: {
    backgroundColor: '#059669',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
  },
  runAllButtonNoLS: {
    backgroundColor: '#D97706',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
  },
  runAllButtonHalf: {
    flex: 1,
  },
  runAllButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  summaryCard: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    padding: 14,
    backgroundColor: '#FFFFFF',
    gap: 12,
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
    padding: 10,
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#111827',
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 2,
  },
  summarySub: {
    fontSize: 10,
    color: '#9CA3AF',
    marginTop: 2,
  },
  copyButton: {
    backgroundColor: '#111827',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  copyButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
  },
  filterChip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  filterChipActive: {
    backgroundColor: '#111827',
    borderColor: '#111827',
  },
  filterChipText: {
    fontSize: 12,
    color: '#374151',
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  tableScrollH: {
    maxHeight: 400,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    backgroundColor: '#111827',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    minWidth: 900,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    paddingVertical: 6,
    paddingHorizontal: 4,
    minWidth: 900,
  },
  tableRowSuccess: {
    backgroundColor: '#F0FDF4',
  },
  tableRowFail: {
    backgroundColor: '#FEF2F2',
  },
  tableHeaderCell: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 11,
  },
  tableCell: {
    fontSize: 11,
    color: '#111827',
    paddingHorizontal: 4,
  },
  cellNo: {
    width: 35,
    textAlign: 'center',
  },
  cellInput: {
    width: 220,
  },
  cellTarget: {
    width: 150,
  },
  cellNlp: {
    width: 100,
  },
  cellLs: {
    width: 140,
  },
  cellStatus: {
    width: 80,
    textAlign: 'center',
  },
  statusSuccess: {
    color: '#059669',
    fontWeight: '700',
  },
  statusFail: {
    color: '#DC2626',
    fontWeight: '700',
  },
  legendBox: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    padding: 12,
    backgroundColor: '#F9FAFB',
    gap: 4,
  },
  legendTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#374151',
  },
  legendText: {
    fontSize: 11,
    color: '#6B7280',
    lineHeight: 16,
  },
});

export default VoiceTestingScreen;
