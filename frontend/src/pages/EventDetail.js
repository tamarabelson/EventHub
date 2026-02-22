import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';
import './EventDetail.css';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

function EventDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [event, setEvent] = useState(null);
  const [guests, setGuests] = useState([]);
  const [media, setMedia] = useState([]);
  const [activeTab, setActiveTab] = useState('guests');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // New guest form
  const [newGuest, setNewGuest] = useState({ name: '', phone: '' });
  const [showAddGuest, setShowAddGuest] = useState(false);

  const fetchEvent = useCallback(async () => {
    try {
      const response = await api.get(`/events/${id}`);
      setEvent(response.data.event);
    } catch (err) {
      setError('Failed to load event');
    }
  }, [id]);

  const fetchGuests = useCallback(async () => {
    try {
      const response = await api.get(`/guests/${id}`);
      setGuests(response.data.guests);
    } catch (err) {
      console.error('Failed to load guests');
    }
  }, [id]);

  const fetchMedia = useCallback(async () => {
    try {
      const response = await api.get(`/media/${id}`);
      setMedia(response.data.media);
    } catch (err) {
      console.error('Failed to load media');
    }
  }, [id]);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchEvent(), fetchGuests(), fetchMedia()]);
      setLoading(false);
    };
    loadData();
  }, [fetchEvent, fetchGuests, fetchMedia]);

  const showMessage = (msg, isError = false) => {
    if (isError) {
      setError(msg);
      setTimeout(() => setError(''), 5000);
    } else {
      setSuccess(msg);
      setTimeout(() => setSuccess(''), 5000);
    }
  };

  const handleSendInvites = async () => {
    setActionLoading('invites');
    try {
      const response = await api.post(`/whatsapp/send-invites/${id}`);
      showMessage(`Invitations sent: ${response.data.sent} successful, ${response.data.failed} failed`);
      await fetchGuests();
    } catch (err) {
      showMessage(err.message || 'Failed to send invitations', true);
    } finally {
      setActionLoading('');
    }
  };

  const handleSendReminder = async () => {
    setActionLoading('reminder');
    try {
      const response = await api.post(`/whatsapp/send-reminder/${id}`, { type: 'after' });
      showMessage(`Reminders sent: ${response.data.sent} successful`);
    } catch (err) {
      showMessage(err.message || 'Failed to send reminders', true);
    } finally {
      setActionLoading('');
    }
  };

  const handleDownloadAll = async () => {
    setActionLoading('download');
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/media/${id}/download`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error('Download failed');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${event.name.replace(/[^a-z0-9]/gi, '_')}_media.zip`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
    } catch (err) {
      showMessage('Failed to download media', true);
    } finally {
      setActionLoading('');
    }
  };

  const handleAddGuest = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/guests/${id}`, newGuest);
      setNewGuest({ name: '', phone: '' });
      setShowAddGuest(false);
      await fetchGuests();
      showMessage('Guest added successfully');
    } catch (err) {
      showMessage(err.message || 'Failed to add guest', true);
    }
  };

  const handleDeleteGuest = async (guestId) => {
    if (!window.confirm('Are you sure you want to remove this guest?')) return;

    try {
      await api.delete(`/guests/${id}/${guestId}`);
      await fetchGuests();
      showMessage('Guest removed');
    } catch (err) {
      showMessage('Failed to remove guest', true);
    }
  };

  const handleDeleteEvent = async () => {
    if (!window.confirm('Are you sure you want to delete this event? This action cannot be undone.')) return;

    try {
      await api.delete(`/events/${id}`);
      navigate('/dashboard');
    } catch (err) {
      showMessage('Failed to delete event', true);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusBadge = (status) => {
    return <span className={`badge badge-${status}`}>{status}</span>;
  };

  if (loading) {
    return (
      <div className="container">
        <div className="loading-container">
          <div className="spinner"></div>
        </div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="container">
        <div className="alert alert-error">Event not found</div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="event-detail-page">
        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        <div className="event-header">
          <div className="event-header-info">
            <h1>{event.name}</h1>
            <p className="event-date">{formatDate(event.date)}</p>
            {getStatusBadge(event.status)}
          </div>

          <div className="event-actions">
            <button
              className="btn btn-primary"
              onClick={handleSendInvites}
              disabled={actionLoading === 'invites'}
            >
              {actionLoading === 'invites' ? <span className="spinner"></span> : 'Send Invites'}
            </button>
            <button
              className="btn btn-secondary"
              onClick={handleSendReminder}
              disabled={actionLoading === 'reminder'}
            >
              {actionLoading === 'reminder' ? <span className="spinner"></span> : 'Send Reminder'}
            </button>
            <button
              className="btn btn-success"
              onClick={handleDownloadAll}
              disabled={actionLoading === 'download' || media.length === 0}
            >
              {actionLoading === 'download' ? <span className="spinner"></span> : 'Download All'}
            </button>
            <button
              className="btn btn-danger"
              onClick={handleDeleteEvent}
            >
              Delete Event
            </button>
          </div>
        </div>

        {event.description && (
          <p className="event-description">{event.description}</p>
        )}

        <div className="event-stats-bar">
          <div className="stat-item">
            <span className="stat-value">{guests.length}</span>
            <span className="stat-label">Total Guests</span>
          </div>
          <div className="stat-item">
            <span className="stat-value">{guests.filter(g => g.invite_sent).length}</span>
            <span className="stat-label">Invites Sent</span>
          </div>
          <div className="stat-item">
            <span className="stat-value">{media.length}</span>
            <span className="stat-label">Media Collected</span>
          </div>
        </div>

        <div className="tabs">
          <button
            className={`tab ${activeTab === 'guests' ? 'active' : ''}`}
            onClick={() => setActiveTab('guests')}
          >
            Guests ({guests.length})
          </button>
          <button
            className={`tab ${activeTab === 'media' ? 'active' : ''}`}
            onClick={() => setActiveTab('media')}
          >
            Media Gallery ({media.length})
          </button>
        </div>

        <div className="tab-content">
          {activeTab === 'guests' && (
            <div className="guests-section">
              <div className="section-header">
                <h2>Guest List</h2>
                <button
                  className="btn btn-outline"
                  onClick={() => setShowAddGuest(!showAddGuest)}
                >
                  + Add Guest
                </button>
              </div>

              {showAddGuest && (
                <form onSubmit={handleAddGuest} className="add-guest-form card">
                  <div className="form-row">
                    <input
                      type="text"
                      placeholder="Guest name"
                      value={newGuest.name}
                      onChange={(e) => setNewGuest({ ...newGuest, name: e.target.value })}
                      required
                    />
                    <input
                      type="tel"
                      placeholder="Phone (with country code)"
                      value={newGuest.phone}
                      onChange={(e) => setNewGuest({ ...newGuest, phone: e.target.value })}
                      required
                    />
                    <button type="submit" className="btn btn-primary">Add</button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => setShowAddGuest(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {guests.length === 0 ? (
                <div className="empty-section">
                  <p>No guests added yet. Add guests to send them invitations.</p>
                </div>
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Phone</th>
                      <th>Invite Sent</th>
                      <th>Media Shared</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {guests.map((guest) => (
                      <tr key={guest.id}>
                        <td>{guest.name}</td>
                        <td>{guest.phone}</td>
                        <td>
                          {guest.invite_sent ? (
                            <span className="badge badge-active">Yes</span>
                          ) : (
                            <span className="badge badge-upcoming">No</span>
                          )}
                        </td>
                        <td>{guest.media_count || 0}</td>
                        <td>
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => handleDeleteGuest(guest.id)}
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {activeTab === 'media' && (
            <div className="media-section">
              {media.length === 0 ? (
                <div className="empty-section">
                  <p>No media collected yet. Media will appear here when guests share photos and videos via WhatsApp.</p>
                </div>
              ) : (
                <div className="media-grid">
                  {media.map((item) => (
                    <div key={item._id} className="media-item">
                      {item.fileType === 'image' ? (
                        <img
                          src={`${API_URL}/uploads/${item.filePath}`}
                          alt={`From ${item.guestName}`}
                        />
                      ) : (
                        <video
                          src={`${API_URL}/uploads/${item.filePath}`}
                          controls
                        />
                      )}
                      <div className="media-info">
                        <span className="media-sender">{item.guestName}</span>
                        <span className="media-time">
                          {new Date(item.timestamp).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default EventDetail;
