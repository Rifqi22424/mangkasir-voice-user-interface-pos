import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Product } from '../types/ProductInterface';

interface ProductState {
  products: Product[];
  loading: boolean;
  error: string | null;
  hasChanges: boolean;
  isSyncing: boolean;
}

const initialState: ProductState = {
  products: [],
  loading: false,
  error: null,
  hasChanges: false,
  isSyncing: false,
};

const productSlice = createSlice({
  name: 'product',
  initialState,
  reducers: {
    fetchProductsRequest(state) {
      state.loading = true;
      state.error = null;
    },
    fetchProductsSuccess(state, action: PayloadAction<Product[]>) {
      state.loading = false;
      state.products = action.payload;
      state.hasChanges = false;
    },
    fetchProductsFailure(state, action: PayloadAction<string>) {
      state.loading = false;
      state.error = action.payload;
    },
    postProductRequest(state) {
      state.loading = true;
      state.error = null;
    },
    postProductSuccess(state, action: PayloadAction<Product>) {
      state.loading = false;
      state.products = [action.payload, ...state.products];
      // Do not set hasChanges = true to avoid unnecessary list reload
    },
    postProductFailure(state, action: PayloadAction<string>) {
      state.loading = false;
      state.error = action.payload;
    },
    updateProductSuccess(state, action: PayloadAction<Product>) {
      state.loading = false;
      state.products = state.products.map(product =>
        product.guid === action.payload.guid ? action.payload : product,
      );
      // Do not set hasChanges = true to avoid unnecessary list reload
    },
    deleteProductSuccess(state, action: PayloadAction<string>) {
      state.products = state.products.filter(
        product => product.guid !== action.payload,
      );
    },
    updateLocalData(state, action: PayloadAction<Product[]>) {
      state.products = action.payload;
    },
    updateProductStock(
      state,
      action: PayloadAction<{ guid: string; stokDelta: number }>,
    ) {
      state.products = state.products.map(p => {
        const matchesGuid = p.guid === action.payload.guid;
        const matchesId = String(p.id) === String(action.payload.guid);
        if (matchesGuid || matchesId) {
          return {
            ...p,
            stok: (p.stok || 0) + action.payload.stokDelta,
          };
        }
        return p;
      });
      // Do not set hasChanges = true to avoid unnecessary list reload
    },
    setHasChanges(state, action: PayloadAction<boolean>) {
      state.hasChanges = action.payload;
    },
    setIsSyncing(state, action: PayloadAction<boolean>) {
      state.isSyncing = action.payload;
    },
  },
});

export const {
  fetchProductsRequest,
  fetchProductsSuccess,
  fetchProductsFailure,
  postProductRequest,
  postProductSuccess,
  postProductFailure,
  updateProductSuccess,
  deleteProductSuccess,
  updateLocalData,
  updateProductStock,
  setHasChanges: setProductHasChanges,
  setIsSyncing,
} = productSlice.actions;

export default productSlice.reducer;
