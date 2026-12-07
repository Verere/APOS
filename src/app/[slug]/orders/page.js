import {  fetchAllOrders } from '@/actions/fetch';
import OrderTable from '@/components/OrderTable';
import TopBar from '@/components/topbar/topbar';
import StoreSettings from '@/models/storeSettings';
import moment from 'moment';


const Orders = async({params})=>{
    const {slug} = await params   
    const businessDate = moment().format('D/MM/YYYY')

    const result = await fetchAllOrders(slug, {
      withMeta: true,
      paginated: true,
      page: 1,
      pageSize: 50,
      businessDate,
      includeSummary: true,
    })
    const orders = Array.isArray(result?.orders) ? result.orders : []
    const serverUnavailable = Boolean(result?.serverUnavailable)
    const serverErrorMessage = String(result?.serverErrorMessage || '')
    const storeSettings = serverUnavailable
      ? null
      : await StoreSettings.findOne({ slug }).select('deliveryEnabled serviceChargeEnabled discountEnabled').lean()
       

    return(
        <>  
        <TopBar />          
       <OrderTable
       patients={orders} 
       slug={slug}
       initialBusinessDate={businessDate}
       initialPage={result?.page || 1}
       pageSize={result?.pageSize || 50}
       totalOrders={Number(result?.totalOrders || 0)}
       orderSummary={result?.summary || null}
         serverUnavailable={serverUnavailable}
         serverErrorMessage={serverErrorMessage}
         deliveryEnabled={storeSettings?.deliveryEnabled === true}
         serviceChargeEnabled={storeSettings?.serviceChargeEnabled === true}
         discountEnabled={storeSettings?.discountEnabled === true}
      
       />
        </>
    )
}
export default Orders;