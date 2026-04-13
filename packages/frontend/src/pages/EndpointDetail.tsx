import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getEndpoint, getEndpointChecks, triggerCheck } from '../api';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { ArrowLeft, Play, AlertCircle, Clock, CheckCircle2, ServerCrash } from 'lucide-react';
import { format } from 'date-fns';

export default function EndpointDetail() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const { data: endpoint, isLoading: isEndpointLoading } = useQuery({
    queryKey: ['endpoint', id],
    queryFn: () => getEndpoint(id!),
    enabled: !!id,
  });

  const { data: checks, isLoading: isChecksLoading } = useQuery({
    queryKey: ['checks', id],
    queryFn: () => getEndpointChecks(id!),
    enabled: !!id,
    refetchInterval: 5000,
  });

  const triggerMutation = useMutation({
    mutationFn: triggerCheck,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['checks', id] });
    },
  });

  if (isEndpointLoading || isChecksLoading) {
    return <div className="p-8 text-center animate-pulse">Loading endpoint details...</div>;
  }

  if (!endpoint) return <div>Endpoint not found.</div>;

  const chartData = checks?.map(c => ({
    time: format(new Date(c.checked_at), 'HH:mm:ss'),
    ms: c.response_time_ms,
    status: c.status,
  })) || [];

  const latestCheck = checks?.[checks.length - 1]; // because we reversed it in API to be chronological
  const isUp = latestCheck?.status === 'up';

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link to="/" className="p-2 hover:bg-muted rounded-full transition-colors text-muted-foreground mr-2">
          <ArrowLeft size={20} />
        </Link>
        <div>
          <h2 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            {endpoint.name}
            {isUp ? (
              <span className="flex items-center text-xs font-medium bg-green-500/10 text-green-500 px-2 py-1 rounded-full border border-green-500/20">
                <span className="w-2 h-2 rounded-full bg-green-500 mr-1.5 animate-pulse"></span>
                Operational
              </span>
            ) : (
              <span className="flex items-center text-xs font-medium bg-red-500/10 text-red-500 px-2 py-1 rounded-full border border-red-500/20">
                <span className="w-2 h-2 rounded-full bg-red-500 mr-1.5 animate-pulse"></span>
                Outage
              </span>
            )}
          </h2>
          <p className="text-muted-foreground text-sm flex items-center gap-2 mt-1">
            <a href={endpoint.url} target="_blank" rel="noreferrer" className="hover:underline">{endpoint.url}</a>
            <span>•</span>
            <span>Interval: {endpoint.interval_minutes}m</span>
          </p>
        </div>
        <div className="ml-auto">
          <button
            onClick={() => triggerMutation.mutate(id!)}
            disabled={triggerMutation.isPending}
            className="flex items-center gap-2 bg-secondary text-secondary-foreground hover:bg-secondary/80 px-4 py-2 rounded-md font-medium transition-colors disabled:opacity-50"
          >
            <Play size={16} /> {triggerMutation.isPending ? 'Checking...' : 'Check Now'}
          </button>
        </div>
      </div>

      {!isUp && latestCheck && (
        <div className="p-5 border border-red-500/30 bg-red-500/10 rounded-xl relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-red-500"></div>
          <div className="flex items-start gap-4">
            <ServerCrash className="w-8 h-8 text-red-500 shrink-0 mt-1" />
            <div>
              <h3 className="text-lg font-bold text-red-500 mb-1">
                Diagnostic Analysis: {latestCheck.failure_category?.replace('_', ' ')}
              </h3>
              <p className="text-red-400 text-sm leading-relaxed mb-3">
                {latestCheck.diagnosis}
              </p>
              <div className="flex gap-4 text-xs font-mono text-red-400/80">
                <span>Status Code: {latestCheck.status_code || 'N/A'}</span>
                <span>Response Time: {latestCheck.response_time_ms}ms</span>
                <span>Failed at: {format(new Date(latestCheck.checked_at), 'MMM d, HH:mm:ss')}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Charts and Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-card border border-border p-6 rounded-xl shadow-sm">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary" /> Response Time History
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorMs" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="time" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `${value}ms`} />
                <Tooltip 
                  contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }}
                  itemStyle={{ color: 'hsl(var(--foreground))' }}
                />
                <Area type="monotone" dataKey="ms" stroke="hsl(var(--primary))" fillOpacity={1} fill="url(#colorMs)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-card border border-border p-6 rounded-xl shadow-sm flex flex-col">
          <h3 className="text-lg font-semibold mb-4">Check Logs</h3>
          <div className="flex-1 overflow-y-auto max-h-[300px] space-y-3 pr-2 custom-scrollbar">
            {[...checks || []].reverse().map((LogCheck) => (
              <div key={LogCheck.id} className="flex items-center justify-between p-3 rounded-md border border-border/50 bg-background/50 text-sm">
                <div className="flex items-center gap-3">
                  {LogCheck.status === 'up' ? (
                    <CheckCircle2 className="w-4 h-4 text-green-500" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-500" />
                  )}
                  <span className="font-mono text-muted-foreground">
                    {format(new Date(LogCheck.checked_at), 'HH:mm:ss')}
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  {LogCheck.status_code && (
                    <span className="text-muted-foreground">{LogCheck.status_code}</span>
                  )}
                  <span className={`font-mono ${LogCheck.status === 'down' ? 'text-red-400' : ''}`}>
                    {LogCheck.response_time_ms}ms
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
