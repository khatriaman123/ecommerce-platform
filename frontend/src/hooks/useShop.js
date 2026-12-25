import { useContext } from 'react';
import ShopContext from '../context/ShopContext.js';

function useShop() {
  const context = useContext(ShopContext);
  if (!context) {
    throw new Error('useShop must be used within a ShopProvider.');
  }
  return context;
}

export default useShop;
