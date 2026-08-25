import {createAxiosInstanceWithToken} from '../../api/AxiosIntance';
import {apiRequest} from '../ApiClient/ApiClient';
// import DatabaseHelper from '../../database/databaseHelper';
import {Product} from '../../types/ProductInterface';

const postProduct = async (product: any) => {
  // dispatch({type: 'POST_PRODUCT_REQUEST'});
  try {
    const url = '/service/v1/products/store';
    const response: any = await apiRequest('post', url, product);
    // dispatch({type: 'POST_PRODUCT_SUCCESS', payload: response.data});
    return response.data;
  } catch (error) {
    console.error(error);
    console.log('error service', error);
    // dispatch({type: 'POST_PRODUCT_FAILURE', payload: (error as any).message});
    throw error;
  }
};

const editProduct = async (product: any) => {
  try {
    const url = `/service/v1/products/put`;
    const response: any = await apiRequest('put', url, product);
    return response;
  } catch (error: any) {
    console.log('SERVER 500 BODY =>', error.response.data);
    console.error(error);
  }
};

const deleteProduct = async (guid: string): Promise<void> => {
  const url = `/service/v1/products/${guid}`;
  const response: any = await apiRequest('delete', url);
  return response;
};

const getProductByBarcode = async (barcode: string, storeId: number) => {
  try {
    const url = `/service/v1/products/barcode/${storeId}/${barcode}`;
    const response = await apiRequest('get', url);
    return response;
  } catch (error) {
    console.error(error);
    throw error;
  }
};

// const saveProductsServerToSqlite = async (products: Product[]) => {
//   const db = DatabaseHelper.getInstance();
//   await db.initDatabase();

//   const sql = `
//     INSERT INTO products (id, name, barcode, price, product_category_id, guid, store_id, image, parent_id, sku, status)
//     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
//   `;

//   try {
//     const values = products.map(item => [
//       item.id,
//       item.name,
//       item.barcode,
//       item.price,
//       item.category.id,
//       item.guid,
//       item.storeId,
//       item.image,
//       item.parent_id ?? null,
//       item.sku ?? null,
//       'synced',
//     ]);

//     for (const value of values) {
//       await db.executeQuery(sql, value);
//       console.log('Product saved to sqlite');
//     }
//   } catch (error) {
//     console.error('Error saving products to sqlite:', error);
//   }
// };

// const addProductToDatabase = async (product: Product) => {
//   const db = DatabaseHelper.getInstance();
//   const sql = `
//     INSERT INTO products (id, name, barcode, price, product_category_id, guid, store_id, image, parent_id, sku, status)
//     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
//   `;
//   const values = [
//     product.id,
//     product.name,
//     product.barcode,
//     product.price,
//     product.category.id,
//     product.guid,
//     product.storeId,
//     product.image,
//     product.parent_id ?? null,
//     product.sku ?? null,
//     product.status ?? 'synced',
//   ];
//   await db.executeQuery(sql, values);
// };

export {
  postProduct,
  editProduct,
  deleteProduct,
  getProductByBarcode,

  // addProductToDatabase,
  // saveProductsServerToSqlite,
};
