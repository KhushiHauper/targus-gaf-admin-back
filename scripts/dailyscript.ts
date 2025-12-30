
import axios from 'axios';
import * as zlib from 'zlib';
import * as xml2js from 'xml2js';
import * as fs from 'fs';
import * as XLSX from 'xlsx';
const ICECAT_USERNAME = 'abhishek_targus';
const ICECAT_PASSKEY = '2c6R2xQUHRXveZ8KtsKP2GWngmXSBs41';
const ICECAT_PASSWORD = 'Abhi@icecat123';

const DAILY_INDEX_URL = 'https://data.icecat.biz/export/level4/EN/daily.index.xml.gz';
const TARGET_CATEGORY_IDS = ['151', '222', '897']; // Monitors, etc.

async function fetchAndUnzipXml(url: string): Promise<string> {
  const response = await axios.get(url, {
    responseType: 'arraybuffer',
    auth: { username: ICECAT_USERNAME, password: ICECAT_PASSWORD },
  });
  const unzipped = zlib.gunzipSync(response.data);
  return unzipped.toString('utf-8');
}

async function fetchProductDetails(productId: string, lang = 'en'): Promise<any> {
  const apiUrl = `https://live.icecat.biz/api?shopname=${ICECAT_USERNAME}&lang=${lang}&icecat_id=${productId}&app_key=${ICECAT_PASSKEY}`;
  try {
    const response = await axios.get(apiUrl, {
      auth: { username: ICECAT_USERNAME, password: ICECAT_PASSWORD },
    });
    return response.data;
  } catch (error: any) {
    console.error(` Error fetching product ${productId}:`, error.message);
    return null;
  }
}


async function main() {
  try {
    const xml = await fetchAndUnzipXml(DAILY_INDEX_URL);
    const parser = new xml2js.Parser({ explicitArray: false });
    const parsed = await parser.parseStringPromise(xml);

    const files = parsed['ICECAT-interface']?.['files.index']?.file;
    if (!files) {
      console.error('No product entries found.');
      return;
    }

    const fileArray = Array.isArray(files) ? files : [files];
    const filteredProducts = fileArray.filter((entry: any) =>
      TARGET_CATEGORY_IDS.includes(entry?.$?.Catid)
    );

    console.log(`✅ Found ${filteredProducts.length} products in target categories.`);

    const BATCH_SIZE = 10;

    const totalProducts = filteredProducts.length;
    const totalBatches = Math.ceil(totalProducts / BATCH_SIZE);
    console.log(`📦 Total products: ${totalProducts}`);
    console.log(`📊 Total batches (10 per batch): ${totalBatches}`);


   

    let finalOutput: any[] = [];

    for (let i = 0; i < filteredProducts.length; i += BATCH_SIZE) {
      const batch = filteredProducts.slice(i, i + BATCH_SIZE);
      console.log(`\n🔄 Processing batch ${i / BATCH_SIZE + 1}`);

      for (let j = 0; j < batch.length; j++) {
        const productId = batch[j]?.$?.Product_ID;
        console.log(`  - Fetching product ID: ${productId}`);
        const productData = await fetchProductDetails(productId);

        if (productData?.data) {
          const data = productData.data;
          finalOutput.push({
            icecatReferenceNumber: data.GeneralInfo.IcecatId,
            Title: data.GeneralInfo.Title,
            brand: data.GeneralInfo.Brand,
            icecat_product_name: data.GeneralInfo.ProductName,
            manufacturerPartNumber: data.GeneralInfo.BrandPartCode,
            ProductCode: data.ProductRelated,
            CategoryName: data.GeneralInfo.Category?.Name?.Value,
            CategoryID: data.GeneralInfo.Category?.CategoryID,
            product_family: data.GeneralInfo.ProductFamily?.Value,
            FeaturesGroups: data.FeaturesGroups?.map((group: any) => ({
              GroupName: group?.FeatureGroup?.Name?.Value,
              Features: (group?.Features || []).map((feat: any) => ({
                Name: feat?.Feature?.Name?.Value,
                Value: feat?.PresentationValue || feat?.Value,
              })),
            })),
     
        });
      }

      await new Promise((res) => setTimeout(res, 300)); // Rate limit delay
    }


const today = new Date();                                    
const stamp = today.toISOString().slice(0,10);  


    // ✅ Save intermediate JSON
   const jsonFileName = `FilteredDetailedProducts_${stamp}.json`; 
    fs.writeFileSync(jsonFileName, JSON.stringify(finalOutput, null, 2), 'utf-8');
    console.log(`📝 Saved JSON after batch ${i / BATCH_SIZE + 1}`);

    // ✅ Save intermediate Excel
    const flatData = finalOutput.map((item) => {
      const flatItem: any = {
        IcecatId: item.icecatReferenceNumber,
        Title: item.Title,
        Brand: item.brand,
        ProductName: item.icecat_product_name,
        BrandPartCode: item.manufacturerPartNumber,
        CategoryName: item.CategoryName,
        CategoryID: item.CategoryID,
        ProductFamily: item.product_family,
      };

      item.FeaturesGroups?.forEach((group: any) => {
        group.Features?.forEach((feature: any) => {
          if (feature?.Name && feature?.Value) {
            flatItem[feature.Name] = feature.Value;
          }
        });
      });

      return flatItem;
    });

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(flatData);
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Products');
   const excelFileName = `FilteredDetailedProducts_${stamp}.xlsx`;  
    XLSX.writeFile(workbook, excelFileName);
    console.log(`📄 Excel saved after batch ${i / BATCH_SIZE + 1}`);
  }

    console.log(`✅ All batches processed successfully.`);

} catch (error: any) {
  console.error('🔥 Fatal error:', error.message);
  console.error(error);
}
}

main();