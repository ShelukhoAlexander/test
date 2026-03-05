import axios from 'axios';
import { WBTariffResponse } from './wb-api.types.js';
import db from '#postgres/knex.js';
import env from '../config/env/env.js';

const WB_API_URL = 'https://common-api.wildberries.ru/api/v1/';


export async function fetchWBTariffsBox(): Promise<WBTariffResponse | null> {
  const token = env.WB_TOKEN;
  if (!token) {
    console.error('WB_API_TOKEN is not set in environment variables');
    return null;
  }


  const today = new Date().toISOString().split('T')[0];

  try {
    const response = await axios.get<WBTariffResponse>(WB_API_URL + 'tariffs/box', {
      headers: {
        Authorization: token,
      },
      params: {
        date: today
      }
    });

    return response.data;
  } catch (error) {
    console.error('Error fetching WB tariffs:', error);
    return null;
  }
}

export async function saveWBTariffsToDb(tariffData: WBTariffResponse) {
  const { dtNextBox, dtTillMax, warehouseList: warehouses } = tariffData.response.data;
  const today = new Date().toISOString().split('T')[0];

  for (const warehouse of warehouses) {
    const coefficient = parseFloat(warehouse.boxDeliveryCoefExpr.replace(',', '.')) || 0;
    
    await db('tariffs')
      .insert({
        date: today,
        warehouse_name: warehouse.warehouseName,
        box_delivery_and_storage_expr: warehouse.boxDeliveryCoefExpr,
        box_delivery_base: warehouse.boxDeliveryBase,
        box_delivery_liter: warehouse.boxDeliveryLiter,
        box_storage_base: warehouse.boxStorageBase,
        box_storage_liter: warehouse.boxStorageLiter,
        coefficient,
        dt_next_box: dtNextBox,
        dt_till_box: dtTillMax,
        last_updated: new Date(),
      })
      .onConflict(['date', 'warehouse_name'])
      .merge();
  }
}
