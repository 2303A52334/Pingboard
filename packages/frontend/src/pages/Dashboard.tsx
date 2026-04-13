import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getEndpoints, createEndpoint } from '../api';
import { Link } from 'react-router-dom';
import { Activity, Plus, ServerCrash, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export default function Dashboard() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data: endpoints, isLoading } = useQuery({
    queryKey: ['endpoints'],
    queryFn: getEndpoints,
    refetchInterval: 5000, // Refetch every 5s
  });

  const createMutation = useMutation({
    mutationFn: createEndpoint,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['endpoints'] });
      setIsModalOpen(false);
    },
  });

  const handleCreate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    createMutation.mutate({
      name: formData.get('name') as string,
      url: formData.get('url') as string,
      interval_minutes: parseInt(formData.get('interval') as string, 10),
    });
  };

  if (isLoading) return <div className="p-8 text-center animate-pulse">Loading endpoints...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold tracking-tight">Dashboard</h2>
        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-md font-medium transition-colors"
        >
          <Plus size={18} /> Add Endpoint
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {endpoints?.length === 0 && (
          <div className="col-span-full p-12 border border-dashed border-border rounded-lg text-center text-muted-foreground flex flex-col items-center">
            <Activity className="h-12 w-12 mb-4 opacity-50" />
            <p>No endpoints configured yet. Add your first API to start monitoring.</p>
          </div>
        )}

        {endpoints?.map((ep) => {
          const isUp = ep.latest_check?.status === 'up';
          const isUnknown = !ep.latest_check;
          const statusColor = isUp ? 'text-green-500' : isUnknown ? 'text-gray-500' : 'text-red-500';
          
          return (
            <Link
              key={ep.id}
              to={`/endpoints/${ep.id}`}
              className="group flex flex-col p-6 bg-card border border-border hover:border-primary/50 transition-all rounded-xl shadow-sm hover:shadow-md"
            >
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="font-semibold text-lg text-card-foreground group-hover:text-primary transition-colors">
                    {ep.name}
                  </h3>
                  <p className="text-sm text-muted-foreground truncate w-48" title={ep.url}>
                    {ep.url}
                  </p>
                </div>
                {isUnknown ? (
                  <Activity className={`w-6 h-6 ${statusColor}`} />
                ) : isUp ? (
                  <CheckCircle2 className={`w-6 h-6 ${statusColor}`} />
                ) : (
                  <XCircle className={`w-6 h-6 ${statusColor} animate-pulse`} />
                )}
              </div>

              <div className="mt-auto pt-4 border-t border-border flex items-center justify-between text-sm">
                <div className="flex flex-col">
                  <span className="text-muted-foreground">24h Uptime</span>
                  <span className="font-mono font-medium">
                    {ep.uptime_24h != null ? `${ep.uptime_24h.toFixed(2)}%` : 'N/A'}
                  </span>
                </div>
                <div className="flex flex-col text-right">
                  <span className="text-muted-foreground">Last Checked</span>
                  <span className="font-medium">
                    {ep.latest_check?.checked_at
                      ? formatDistanceToNow(new Date(ep.latest_check.checked_at), { addSuffix: true })
                      : 'Never'}
                  </span>
                </div>
              </div>

              {!isUp && !isUnknown && (
                <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-md flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-red-500 uppercase tracking-wider">
                      {ep.latest_check?.failure_category?.replace('_', ' ')}
                    </p>
                    <p className="text-xs text-red-400 mt-1 line-clamp-2">
                      {ep.latest_check?.diagnosis}
                    </p>
                  </div>
                </div>
              )}
            </Link>
          );
        })}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="bg-card border border-border p-6 rounded-xl shadow-xl w-full max-w-md">
            <h3 className="text-xl font-semibold mb-4">Add Endpoint</h3>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Name</label>
                <input
                  name="name"
                  required
                  placeholder="Production API"
                  className="w-full p-2 bg-background border border-input rounded-md focus:ring-2 focus:ring-ring focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">URL</label>
                <input
                  name="url"
                  type="url"
                  required
                  placeholder="https://api.example.com/health"
                  className="w-full p-2 bg-background border border-input rounded-md focus:ring-2 focus:ring-ring focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Check Interval (Minutes)</label>
                <input
                  name="interval"
                  type="number"
                  min="1"
                  max="60"
                  defaultValue="1"
                  required
                  className="w-full p-2 bg-background border border-input rounded-md focus:ring-2 focus:ring-ring focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 hover:bg-muted text-muted-foreground rounded-md transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-md font-medium transition-colors disabled:opacity-50"
                >
                  {createMutation.isPending ? 'Adding...' : 'Add Endpoint'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
