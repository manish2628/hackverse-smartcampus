import React, { useState } from 'react';
import {
  BookmarkCheck,
  CheckCircle2,
  Globe,
  Info,
  PlugZap,
  RefreshCw,
  RotateCcw,
  Sun,
  UserCheck,
} from 'lucide-react';
import type { LibrarySeat } from '../types/library';

interface SeatAvailabilityViewProps {
  seats: LibrarySeat[];
  selectedSeatId: string | null;
  isOnlineSynced: boolean;
  isVerifiedUser: boolean;
  onSelectSeat: (seatId: string) => Promise<void> | void;
  onReleaseSeat: () => Promise<void> | void;
  onSimulateRefresh: () => Promise<void> | void;
  onResetDemo: () => void;
  onOpenAuth: () => void;
}

const FLOORS = ['All Floors', 'Floor 1', 'Floor 2', 'Floor 3'] as const;

export const SeatAvailabilityView: React.FC<SeatAvailabilityViewProps> = ({
  seats,
  selectedSeatId,
  isOnlineSynced,
  isVerifiedUser,
  onSelectSeat,
  onReleaseSeat,
  onSimulateRefresh,
  onResetDemo,
  onOpenAuth,
}) => {
  const [floorFilter, setFloorFilter] = useState<(typeof FLOORS)[number]>('All Floors');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [busySeatId, setBusySeatId] = useState<string | null>(null);

  const filteredSeats = seats.filter((seat) => {
    const matchesFloor = floorFilter === 'All Floors' || seat.floor === floorFilter;
    const matchesStatus = !onlyAvailable || seat.status === 'available' || seat.id === selectedSeatId;
    return matchesFloor && matchesStatus;
  });

  const totalSeats = seats.length;
  const availableCount = seats.filter((s) => s.status === 'available').length;
  const occupiedCount = totalSeats - availableCount;
  const selectedSeat = seats.find((s) => s.id === selectedSeatId) ?? null;

  const handleSeatClick = async (seat: LibrarySeat) => {
    if (busySeatId) return;

    if (seat.id === selectedSeatId) {
      setBusySeatId(seat.id);
      try {
        await onReleaseSeat();
        setFeedbackMessage(`Released seat ${seat.code}. It is now available online for other students.`);
      } catch (err) {
        setFeedbackMessage(err instanceof Error ? err.message : 'Could not release seat.');
      } finally {
        setBusySeatId(null);
      }
      return;
    }

    if (seat.status === 'occupied') {
      setFeedbackMessage(
        `Seat ${seat.code} (${seat.floor}) is currently occupied. Please choose any green Available seat.`
      );
      return;
    }

    setBusySeatId(seat.id);
    try {
      await onSelectSeat(seat.id);
      setFeedbackMessage(
        isVerifiedUser
          ? `Seat ${seat.code} (${seat.floor}) reserved online! Other students can see it is occupied.`
          : `Seat ${seat.code} selected locally for preview. Sign in with Google or verified email to reserve it online for everyone.`
      );
    } catch (err) {
      setFeedbackMessage(err instanceof Error ? err.message : 'Could not reserve seat.');
    } finally {
      setBusySeatId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Online Status & Simulated Sensor Notice */}
      <div className="bg-amber-50/90 backdrop-blur-sm border border-amber-200 rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-amber-950 leading-relaxed">
            <span className="font-semibold">
              {isOnlineSynced ? 'Live Online Seat Board: ' : 'Online Seat Board (Baseline Demo): '}
            </span>
            Students can check seat availability online anytime. Seat reservations by signed-in
            students sync in real time via Firestore; initial baseline occupancy is simulated (not
            hardware IoT sensors).
          </div>
        </div>

        {!isVerifiedUser && (
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-3 py-1.5 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign In to Sync Online
          </button>
        )}
      </div>

      {/* Header Stats & Demo Controls */}
      <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <p className="text-xs text-slate-500 font-medium">Available Seats</p>
            <p className="text-2xl font-bold text-green-700 tabular-nums">{availableCount}</p>
          </div>
          <div className="h-8 w-px bg-slate-200 hidden sm:block" />
          <div>
            <p className="text-xs text-slate-500 font-medium">Occupied Seats</p>
            <p className="text-2xl font-bold text-red-700 tabular-nums">{occupiedCount}</p>
          </div>
          <div className="h-8 w-px bg-slate-200 hidden sm:block" />
          <div>
            <p className="text-xs text-slate-500 font-medium">Selected Seat</p>
            <p className="text-2xl font-bold text-blue-700 tabular-nums">
              {selectedSeat ? selectedSeat.code : 'None'}
            </p>
          </div>
          <div className="h-8 w-px bg-slate-200 hidden sm:block" />
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <Globe className={`w-4 h-4 ${isOnlineSynced ? 'text-green-600' : 'text-slate-400'}`} />
            <span>{isOnlineSynced ? 'Firestore Live Sync On' : 'Baseline View'}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={async () => {
              try {
                await onSimulateRefresh();
                setFeedbackMessage('Simulated demo seat activity updated.');
              } catch (err) {
                setFeedbackMessage(err instanceof Error ? err.message : 'Update failed.');
              }
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-slate-100 text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Simulate Activity</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onResetDemo();
              setFeedbackMessage('Local seat view reset.');
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-200 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset View</span>
          </button>
        </div>
      </div>

      {/* Filters + Color-Blind Safe Legend */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/80 rounded-lg">
            {FLOORS.map((floor) => (
              <button
                key={floor}
                type="button"
                onClick={() => setFloorFilter(floor)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  floorFilter === floor
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {floor}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setOnlyAvailable((prev) => !prev)}
            className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              onlyAvailable
                ? 'bg-green-50 border-green-300 text-green-800'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {onlyAvailable ? 'Showing Available Only' : 'Filter: Available Only'}
          </button>
        </div>

        {/* Explicit Icon + Color + Text Legend */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700 bg-white/85 px-3 py-1.5 rounded-lg border border-slate-200">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-green-600" />
            <span className="font-medium text-green-800">Available</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <UserCheck className="w-4 h-4 text-red-600" />
            <span className="font-medium text-red-800">Occupied</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <BookmarkCheck className="w-4 h-4 text-blue-700" />
            <span className="font-medium text-blue-800">Selected by You</span>
          </span>
        </div>
      </div>

      {/* Inline Feedback Banner */}
      {feedbackMessage && (
        <div
          role="status"
          className="bg-white border border-slate-200 rounded-lg px-4 py-2.5 text-xs sm:text-sm text-slate-700 flex items-center justify-between gap-3"
        >
          <span>{feedbackMessage}</span>
          <button
            type="button"
            onClick={() => setFeedbackMessage(null)}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Selected Seat Action Strip */}
      {selectedSeat && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-900 tabular-nums">
              Active Reservation: Seat {selectedSeat.code}
            </p>
            <p className="text-xs text-slate-600">
              {selectedSeat.floor} · {selectedSeat.zone}
              {selectedSeat.hasPowerOutlet ? ' · Power Outlet' : ''}
              {selectedSeat.nearWindow ? ' · Window Side' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={async () => {
              await onReleaseSeat();
              setFeedbackMessage(`Seat ${selectedSeat.code} released.`);
            }}
            className="px-4 py-2 bg-white border border-red-200 text-red-700 text-xs font-semibold rounded-lg hover:bg-red-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Release Seat
          </button>
        </div>
      )}

      {/* Interactive Seat Grid */}
      {filteredSeats.length === 0 ? (
        <div className="bg-white/95 border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-semibold text-slate-900">No seats match the current filter</p>
          <p className="text-xs text-slate-500 mt-1">
            Try switching floors or turning off the Available Only filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setFloorFilter('All Floors');
              setOnlyAvailable(false);
            }}
            className="mt-4 px-4 py-2 bg-blue-700 text-white text-xs font-medium rounded-lg hover:bg-blue-800 cursor-pointer"
          >
            Show All Seats
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
          {filteredSeats.map((seat) => {
            const isSelected = seat.id === selectedSeatId;
            const isAvailable = seat.status === 'available';
            const isBusy = busySeatId === seat.id;

            let containerStyle =
              'bg-red-50/90 border-red-200 text-red-900 hover:bg-red-50';
            if (isSelected) {
              containerStyle =
                'bg-blue-50/95 border-blue-600 text-blue-950 ring-2 ring-blue-600/20';
            } else if (isAvailable) {
              containerStyle =
                'bg-green-50/90 border-green-300 text-green-950 hover:bg-green-100 hover:border-green-400';
            }

            return (
              <button
                key={seat.id}
                type="button"
                disabled={isBusy}
                onClick={() => handleSeatClick(seat)}
                aria-pressed={isSelected}
                aria-label={`Seat ${seat.code}, ${seat.floor}, ${
                  isSelected ? 'Selected by you' : isAvailable ? 'Available' : 'Occupied'
                }`}
                className={`text-left border rounded-xl p-3.5 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer disabled:opacity-60 ${containerStyle}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold tabular-nums">{seat.code}</span>
                  {isSelected ? (
                    <BookmarkCheck className="w-4 h-4 text-blue-700 shrink-0" />
                  ) : isAvailable ? (
                    <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                  ) : (
                    <UserCheck className="w-4 h-4 text-red-600 shrink-0" />
                  )}
                </div>

                <p className="mt-2 text-xs font-semibold">
                  {isBusy
                    ? 'Updating...'
                    : isSelected
                      ? 'Selected'
                      : isAvailable
                        ? 'Available'
                        : 'Occupied'}
                </p>
                <p className="mt-0.5 text-[11px] opacity-80 truncate">
                  {seat.floor}
                </p>

                <div className="mt-2.5 pt-2 border-t border-current/10 flex items-center gap-2 text-[11px] opacity-75">
                  {seat.hasPowerOutlet && (
                    <span className="inline-flex items-center gap-0.5" title="Power Outlet">
                      <PlugZap className="w-3 h-3" />
                      <span>Plug</span>
                    </span>
                  )}
                  {seat.nearWindow && (
                    <span className="inline-flex items-center gap-0.5" title="Near Window">
                      <Sun className="w-3 h-3" />
                      <span>Window</span>
                    </span>
                  )}
                  {!seat.hasPowerOutlet && !seat.nearWindow && <span>Standard Desk</span>}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
