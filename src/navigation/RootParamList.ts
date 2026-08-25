import { NavigatorScreenParams } from '@react-navigation/native';
import { CartInterface } from '../hooks/useOrderDetail';
import { Product } from '../types/ProductInterface';
import { ProductReportItem } from '../services/report-new/useFetchProductReport-new';
import { DailyReportItem } from '../services/report-new/useFetchIncomeReport-new';

export type HomeTabParamList = {
  Home: undefined;
  Product: undefined;
  Orders:
    | {
        SuccessIdTab?: string;
      }
    | undefined;
  Stock: undefined;
  Profile: undefined;
};

export type MainDrawerParamList = {
  HomeTab: NavigatorScreenParams<HomeTabParamList>;
  Setting: undefined;
  Arsip: undefined;
  Report: undefined;
  CustomerService: undefined;
  StockManagement: undefined;
  HistoryTransaction: undefined;
  StoreCash: undefined;
  CustomerManagement: undefined;
};

export type RootStackParamList = {
  // ChoseLangAuth: undefined;
  Main: NavigatorScreenParams<MainDrawerParamList>;
  Notification: undefined;
  Arsip: undefined;
  CustomerService: undefined;
  Setting: undefined;
  Report: undefined;
  OTP:
    | {
        email?: string;
      }
    | undefined;
  ChooseStore: undefined;
  VoiceTesting: undefined;
  ScanBarcode: {
    tabId: any;
  };
  // ScanAddBarcode: undefined;
  ScanAddBarcodeEditScreen: {
    screenType?: 'add' | 'edit';
  };
  ScanEditByBarcode: undefined;
  AddProduct: {
    barcode?: string;
  };
  EditProduct: {
    barcode?: string;
    product?: Product;
  };
  Login: undefined;
  Register: undefined;
  OAuthProfileSetup: undefined;
  Onboarding: undefined;
  // Receipt: undefined;
  Printer: undefined;
  OrderDetail: {
    id: string | number;
    transactionId: string;
    cart: string;
    tabName: string;
    tax?: any;
    discount?: any;
    cartItems?: CartInterface[];
    voiceEnabled?: boolean;
    voiceInitialModule?: 'payment_method' | 'post_payment';
  };
  SuccessTransaction: {
    id: string | number;
    cart: string;
    tabName: string;
    totalAmount: any;
    totalAmountWithOutTaxDiscount: any;
    paymentAmount: any;
    changeAmount: any;
    paymentMethod: any;
    date: string;
    transactionId: string;
    transactionGuid?: string;
    tax?: any;
    discount?: any;
    cartItems?: CartInterface[];
    storeId?: number;
    storeName?: string;
    storeAddress?: string;
    cashierName?: string;
    customer?: string;
    voicePostAction?: 'print_receipt' | 'share_receipt';
  };
  DetailInvoice: {
    id: string | number;
    cart: any;
    tabName: string;
    totalAmount: any;
    totalAmountWithOutTaxDiscount: any;
    paymentAmount: any;
    changeAmount: any;
    paymentMethod: any;
    date: string;
    transactionId: string;
    transactionGuid: string;
    tax?: any;
    discount?: any;
    cartItems?: CartInterface[];
    storeId?: number;
    storeName?: string;
    storeAddress?: string;
    isFromOffline?: boolean;
    isFromSuccessTransaction?: boolean;
    flag?: string;
    cashierName?: string;
    customer?: string;
    voicePostAction?: 'print_receipt' | 'share_receipt';
  };
  // ProductReport: undefined;
  TransactionReport: undefined;
  TransactionReportDetail: {
    transaction: any;
  };
  ProductReportDetail: {
    product: ProductReportItem;
  };
  IncomeReportDetail: {
    dailyReport: DailyReportItem;
  };
  IncomeReportPreview: {
    startDate: string;
    endDate: string;
    storeId: number;
  };
  ResetPassword: undefined;
  ContactUs: undefined;
  ForgetPassword: undefined;
  Tax: undefined;
  Discount: undefined;
  PaymentMethod: undefined;
  FAQ: undefined;
  IncomeReport: undefined;
  ProductReport: undefined;
  ManageCategory: undefined;
  ManageCashCategory: undefined;
  UserGuide: undefined;
  AccountInformation: undefined;
  ChoseLang: undefined;
  StockInScreen: undefined;
  StockOutScreen: undefined;
  AddStockInScreen: undefined;
  AddStockOutScreen: undefined;
  OverviewStockIn: {
    stockType:
      | 'initial'
      | 'in'
      | 'out'
      | 'return'
      | 'adjustment'
      | 'damaged'
      | 'sold'
      | 'stock';
  };
  OverviewStockOut: {
    stockType: 'damaged' | 'sold' | 'adjustment';
  };
  StockInDetailScreen: {
    stockInId: number;
  };
  StockOutDetailScreen: {
    stockOutId: number;
  };
  HistoryTransaction: undefined;
  // CategoryStoreCash: undefined;
};
