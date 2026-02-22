import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import './CreateEvent.css';

function CreateEvent() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    date: '',
    description: '',
    welcome_message: ''
  });
  const [guests, setGuests] = useState([{ name: '', phone: '' }]);
  const [csvFile, setCsvFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleGuestChange = (index, field, value) => {
    const newGuests = [...guests];
    newGuests[index][field] = value;
    setGuests(newGuests);
  };

  const addGuestRow = () => {
    setGuests([...guests, { name: '', phone: '' }]);
  };

  const removeGuestRow = (index) => {
    if (guests.length > 1) {
      setGuests(guests.filter((_, i) => i !== index));
    }
  };

  const handleFileChange = (e) => {
    setCsvFile(e.target.files[0]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Create event
      const eventResponse = await api.post('/events', formData);
      const eventId = eventResponse.data.event.id;

      // Add guests manually entered
      const validGuests = guests.filter(g => g.name && g.phone);
      for (const guest of validGuests) {
        await api.post(`/guests/${eventId}`, guest);
      }

      // Upload CSV if provided
      if (csvFile) {
        const formDataUpload = new FormData();
        formDataUpload.append('file', csvFile);
        await api.uploadFile(`/guests/${eventId}/csv`, formDataUpload);
      }

      navigate(`/events/${eventId}`);
    } catch (err) {
      setError(err.message || 'Failed to create event');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <div className="create-event-page">
        <h1>Create New Event</h1>

        <form onSubmit={handleSubmit}>
          {error && <div className="alert alert-error">{error}</div>}

          <div className="card form-section">
            <h2>Event Details</h2>

            <div className="form-group">
              <label htmlFor="name">Event Name *</label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="e.g., John's Wedding"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="date">Event Date *</label>
              <input
                type="datetime-local"
                id="date"
                name="date"
                value={formData.date}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="description">Description</label>
              <textarea
                id="description"
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="Add details about your event..."
                rows={3}
              />
            </div>

            <div className="form-group">
              <label htmlFor="welcome_message">Custom Welcome Message</label>
              <textarea
                id="welcome_message"
                name="welcome_message"
                value={formData.welcome_message}
                onChange={handleChange}
                placeholder="Hi [name]! You're invited to share your photos & videos from [event name] on [date]..."
                rows={3}
              />
              <small className="form-help">
                Use [name], [event name], and [date] as placeholders.
              </small>
            </div>
          </div>

          <div className="card form-section">
            <h2>Add Guests</h2>

            <div className="guests-manual">
              <h3>Add Manually</h3>
              {guests.map((guest, index) => (
                <div key={index} className="guest-row">
                  <input
                    type="text"
                    placeholder="Guest name"
                    value={guest.name}
                    onChange={(e) => handleGuestChange(index, 'name', e.target.value)}
                  />
                  <input
                    type="tel"
                    placeholder="Phone (with country code)"
                    value={guest.phone}
                    onChange={(e) => handleGuestChange(index, 'phone', e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => removeGuestRow(index)}
                    disabled={guests.length === 1}
                  >
                    Remove
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="btn btn-outline"
                onClick={addGuestRow}
              >
                + Add Another Guest
              </button>
            </div>

            <div className="guests-divider">
              <span>OR</span>
            </div>

            <div className="guests-csv">
              <h3>Upload CSV</h3>
              <p className="form-help">
                Upload a CSV file with columns: name, phone
              </p>
              <input
                type="file"
                accept=".csv"
                onChange={handleFileChange}
                className="file-input"
              />
              {csvFile && (
                <p className="file-selected">Selected: {csvFile.name}</p>
              )}
            </div>
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigate('/dashboard')}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <span className="spinner"></span> : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateEvent;
