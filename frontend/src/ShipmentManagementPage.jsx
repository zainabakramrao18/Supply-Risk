
import { useEffect, useState } from 'react'
import './ShipmentManagementPage.css'

function ShipmentManagementPage() {
  const [commodities, setCommodities] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [form, setForm] = useState({
    commodity: '',
    origin: 'Multan',
    destination: 'Lahore',
    quantity: '',
    unit: 'KG',
    departureDate: '',
    vehicle: 'Medium truck',
    packaging: ''
  })

  useEffect(() => {
    fetch('http://127.0.0.1:8000/api/commodities')
      .then(response => {
        if (!response.ok) throw new Error('Could not load commodities')
        return response.json()
      })
      .then(data => {
        setCommodities(data.commodities || [])
        setLoading(false)
      })
      .catch(() => {
        setError('Unable to load commodities. Please check that the backend is running.')
        setLoading(false)
      })
  }, [])

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    alert('Shipment details captured successfully. Risk assessment will be added next.')
  }

  return (
    <div className="shipment-page">
      <h2>Create New Shipment</h2>
      <p>Enter shipment details to prepare a commodity transportation risk assessment.</p>

      {loading && <p>Loading commodities...</p>}
      {error && <p>{error}</p>}

      {!loading && !error && (
        <form onSubmit={handleSubmit}>
          <label>Commodity</label>
          <select name="commodity" value={form.commodity} onChange={handleChange} required>
            <option value="">Select commodity</option>
            {commodities.map(item => (
              <option key={item.commodity} value={item.commodity}>
                {item.commodity}
              </option>
            ))}
          </select>

          <label>Origin</label>
          <select name="origin" value={form.origin} onChange={handleChange}>
            <option>Multan</option>
            <option>Lahore</option>
          </select>

          <label>Destination</label>
          <select name="destination" value={form.destination} onChange={handleChange}>
            <option>Lahore</option>
            <option>Multan</option>
          </select>

          <label>Shipment Quantity</label>
          <input
            type="number"
            name="quantity"
            min="0.01"
            step="any"
            value={form.quantity}
            onChange={handleChange}
            placeholder="Enter quantity"
            required
          />

          <label>Quantity Unit</label>
          <select name="unit" value={form.unit} onChange={handleChange}>
            <option>KG</option>
            <option>L</option>
            <option>Dozen</option>
          </select>

          <label>Departure Date</label>
          <input
            type="date"
            name="departureDate"
            value={form.departureDate}
            onChange={handleChange}
            required
          />

          <label>Vehicle Type</label>
          <select name="vehicle" value={form.vehicle} onChange={handleChange}>
            <option>Small pickup</option>
            <option>Light commercial truck</option>
            <option>Medium truck</option>
            <option>Heavy truck</option>
            <option>Refrigerated truck</option>
          </select>

          <label>Packaging</label>
          <input
            type="text"
            name="packaging"
            value={form.packaging}
            onChange={handleChange}
            placeholder="Enter packaging type"
          />

          <button type="submit">Create Shipment</button>
        </form>
      )}
    </div>
  )
}

export default ShipmentManagementPage
