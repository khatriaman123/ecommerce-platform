import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import * as orderService from '../services/orderService.js';
import formatPrice from '../utils/formatPrice.js';
import {
  formatOrderDate,
  formatOrderStatus,
  ORDER_STATUS_OPTIONS,
} from '../utils/orderUtils.js';

function ManageOrdersPage() {
  const { token } = useAuth();
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError('');
    orderService.getManagedOrders({
      page,
      limit: 20,
      search: appliedSearch,
      status,
    }, token)
      .then((result) => {
        if (active) {
          setOrders(result.orders);
          setPagination(result.pagination);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message);
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [appliedSearch, page, reloadKey, status, token]);

  function handleSearch(event) {
    event.preventDefault();
    setPage(1);
    setAppliedSearch(search.trim());
  }

  function handleStatusChange(event) {
    setPage(1);
    setStatus(event.target.value);
  }

  return (
    <section className="order-page" aria-labelledby="manage-orders-heading">
      <div className="shop-page-heading">
        <div>
          <p className="eyebrow">Staff tools</p>
          <h1 id="manage-orders-heading">Order management</h1>
          <p>Search orders, review their details and move them through the order workflow.</p>
        </div>
      </div>

      <div className="order-management-filters">
        <form className="order-search-form" onSubmit={handleSearch}>
          <label htmlFor="order-search">Search orders</label>
          <div>
            <input
              id="order-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              maxLength={100}
              placeholder="Order number or customer"
            />
            <button className="button-link" type="submit">Search</button>
          </div>
        </form>
        <label htmlFor="order-status-filter">
          Filter by status
          <select
            id="order-status-filter"
            value={status}
            onChange={handleStatusChange}
          >
            <option value="">All statuses</option>
            {ORDER_STATUS_OPTIONS.map((option) => (
              <option value={option} key={option}>{formatOrderStatus(option)}</option>
            ))}
          </select>
        </label>
      </div>

      {error && (
        <div className="shop-error" role="alert">
          <p>{error}</p>
          <button
            className="product-form-cancel"
            type="button"
            onClick={() => setReloadKey((current) => current + 1)}
          >
            Try again
          </button>
        </div>
      )}
      {isLoading ? (
        <p className="catalog-state" role="status">Loading orders…</p>
      ) : orders.length === 0 ? (
        <div className="shop-empty-state">
          <h2>No matching orders</h2>
          <p>Try changing your search or status filter.</p>
        </div>
      ) : (
        <>
          <div className="order-management-table-wrap">
            <table className="order-management-table">
              <thead>
                <tr>
                  <th scope="col">Order</th>
                  <th scope="col">Customer</th>
                  <th scope="col">Date</th>
                  <th scope="col">Total</th>
                  <th scope="col">Payment</th>
                  <th scope="col">Status</th>
                  <th scope="col"><span className="visually-hidden">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td data-label="Order">{order.orderNumber}</td>
                    <td data-label="Customer">
                      {order.customerSnapshot.fullName}
                      <span className="order-table-secondary">
                        {order.customerSnapshot.email}
                      </span>
                    </td>
                    <td data-label="Date">{formatOrderDate(order.createdAt)}</td>
                    <td data-label="Total">{formatPrice(order.total)}</td>
                    <td data-label="Payment">
                      {order.paymentMethod}
                      <span className="order-table-secondary">
                        {formatOrderStatus(order.paymentStatus)}
                      </span>
                    </td>
                    <td data-label="Status">
                      <span className={`order-status-pill order-status-${order.status}`}>
                        {formatOrderStatus(order.status)}
                      </span>
                    </td>
                    <td data-label="Actions">
                      <Link className="text-link" to={`/manage/orders/${order.id}`}>
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pagination && pagination.totalPages > 1 && (
            <nav className="order-pagination" aria-label="Order pages">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
              >
                Previous
              </button>
              <span>Page {pagination.page} of {pagination.totalPages}</span>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((current) => current + 1)}
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}

export default ManageOrdersPage;
