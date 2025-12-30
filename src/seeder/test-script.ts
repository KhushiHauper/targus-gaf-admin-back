import axios from 'axios';
const fs = require('fs');
require('dotenv').config();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Fetch laptop products from Icecat with pagination and process them in batches of 10
async function fetchLaptopsFromIcecat() {
  let totalFetched = 0;
  let page = 0; // Start at page 0
  const limit = 250; // Total products to fetch
  const batchSize = 10; // Fetch 10 products at a time

  // Create a writable stream to store product models and titles
  const fileStream = fs.createWriteStream('products.txt', { flags: 'a' });

  while (totalFetched < limit) {
    const data = JSON.stringify({
      searchString: 'laptops',
      sort: ['updated', 'desc'],
      params: {
        keyword: 'laptops',
        categoryId: '151',
      },
      codes: {
        ean: [],
        mpn: [],
      },
      facetParams: [],
      p: page, // Pagination starts at 0 and increases for each iteration
    });

    const config = {
      method: 'post',
      maxBodyLength: Infinity,
      url: 'https://icecat.biz/search/rest/get-products-list',
      headers: {
        'Content-Type': 'application/json',
        Cookie:
          'SId=l66e949bb278c60.09638296_2e1d5805086f800e1c3f4b709d31079b517c404d; ULocation=WW%7Cen',
      },
      data: data,
    };

    try {
      const response = await axios.request(config);
      const products = response.data.products;

      console.log(
        `Fetched ${products.length} products from Icecat on page ${page}.`,
      );

      // Fetch details for each product and append them to the file
      for (const product of products) {
        if (totalFetched >= limit) break; // Stop if we've reached 150 products

        const productId = product.product_id;
        const response = await fetchProductDetails(productId);

        if (response) {
          // Append the product model and title to the file
          fileStream.write(
            `Model: ${productId}, Brand:${response.brand}, Title: ${response.title}\n`,
          );
          console.log(
            `Model: ${productId},Brand:${response.brand}, Title: ${response.title}`,
          );
          totalFetched++;
        }

        await sleep(1000); // Sleep for 1 second between requests
      }

      page++; // Increment page number for the next batch
    } catch (error) {
      console.error('Error fetching laptops from Icecat:', error);
    }
  }

  // Close the file stream when done
  fileStream.end();
}

// Fetch detailed data for each product from Icecat
async function fetchProductDetails(productId) {
  const detailConfig = {
    method: 'get',
    url: `https://live.icecat.biz/api?shopname=abhishek_targus&lang=en&content=&icecat_id=${productId}&app_key=2c6R2xQUHRXveZ8KtsKP2GWngmXSBs41`,
    headers: {
      'Content-Type': 'application/json',
    },
  };

  try {
    const detailedResponse = await axios.request(detailConfig);
    const title = detailedResponse.data.data.GeneralInfo.Title;
    const brand = detailedResponse.data.data.GeneralInfo.Brand;
    return { title: title, brand: brand };
  } catch (error) {
    console.error(`Failed to fetch details for product ${productId}:`, error);
    return null;
  }
}

// Run the seeder and Icecat fetcher
async function runSeeder() {
  await fetchLaptopsFromIcecat();
}

runSeeder();
