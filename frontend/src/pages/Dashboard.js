import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import './Dashboard.css';

function Dashboard() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchEvents();
  }, []);

  const fetchEvents = async () => {
    try {
      const response = await api.get('/events');
      setEvents(response.data.events);
    } catch (err) {
      setError('Failed to load events');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getStatusBadge = (status) => {
    const statusClass = `badge badge-${status}`;
    return <span className={statusClass}>{status}</span>;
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

  return (
    <div className="container">
      <div className="dashboard-header">
        <h1>My Events</h1>
        <Link to="/events/new" className="btn btn-primary">
          + Create Event
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {events.length === 0 ? (
        <div className="empty-state">
          <h2>No events yet</h2>
          <p>Create your first event to start collecting media from your guests.</p>
          <Link to="/events/new" className="btn btn-primary">
            Create Your First Event
          </Link>
        </div>
      ) : (
        <div className="events-grid">
          {events.map((event) => (
            <Link to={`/events/${event.id}`} key={event.id} className="event-card">
              <div className="event-card-header">
                <h3>{event.name}</h3>
                {getStatusBadge(event.status)}
              </div>
              <p className="event-date">{formatDate(event.date)}</p>
              {event.description && (
                <p className="event-description">{event.description}</p>
              )}
              <div className="event-stats">
                <div className="stat">
                  <span className="stat-value">{event.guest_count || 0}</span>
                  <span className="stat-label">Guests</span>
                </div>
                <div className="stat">
                  <span className="stat-value">{event.media_count || 0}</span>
                  <span className="stat-label">Media</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default Dashboard;
