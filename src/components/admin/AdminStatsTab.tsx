import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Database, Download } from 'lucide-react';
import {
  Album,
  AlbumPhoto,
  AnalyticsDaily,
  CommentItem,
  JournalPost,
  MemoryItem,
} from '../../types';

interface AdminStatsTabProps {
  analytics: AnalyticsDaily[];
  posts: JournalPost[];
  albums: Album[];
  photos: AlbumPhoto[];
  memories: MemoryItem[];
  comments: CommentItem[];
  onSeed: () => void;
  onBackup: () => void;
  seeding: boolean;
}

export function AdminStatsTab({
  analytics,
  posts,
  albums,
  photos,
  memories,
  comments,
  onSeed,
  onBackup,
  seeding,
}: AdminStatsTabProps) {
  const [range, setRange] = useState<'day' | 'week' | 'month'>('week');

  const totalViews = useMemo(
    () => analytics.reduce((acc, a) => acc + (a.views || 0), 0),
    [analytics]
  );
  const totalHomeViews = useMemo(
    () => analytics.reduce((acc, a) => acc + (a.homeViews || 0), 0),
    [analytics]
  );

  const chartData = useMemo(() => {
    const sliceCount = range === 'day' ? 7 : range === 'week' ? 14 : 30;
    const recent = analytics.slice(-sliceCount);
    if (recent.length > 0) {
      return recent.map((item) => ({
        label: item.dateKey.slice(5),
        views: item.views,
        homeViews: item.homeViews,
      }));
    }
    return [{ label: 'Hôm nay', views: 0, homeViews: 0 }];
  }, [analytics, range]);

  const topPosts = useMemo(
    () =>
      [...posts]
        .sort((a, b) => b.likesCount - a.likesCount)
        .slice(0, 5)
        .map((p) => ({
          name: p.title.length > 22 ? `${p.title.slice(0, 22)}…` : p.title,
          likes: p.likesCount,
          views: p.viewsCount,
        })),
    [posts]
  );

  const kpis = [
    { label: 'Tổng lượt truy cập', value: totalViews },
    { label: 'Lượt xem trang chủ', value: totalHomeViews },
    { label: 'Bài viết nhật ký', value: posts.length },
    { label: 'Album ảnh', value: albums.length },
    { label: 'Tổng hình ảnh', value: photos.length },
    { label: 'Kỷ niệm', value: memories.length },
    { label: 'Bình luận', value: comments.length },
    {
      label: 'Lượt yêu thích',
      value: posts.reduce((acc, p) => acc + p.likesCount, 0),
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-editorial text-3xl">Thống kê & Sao lưu</h2>
          <p className="text-xs text-[#777777] dark:text-[#A0A0A0]">
            Dữ liệu trực tiếp từ Firestore · đồng bộ đa thiết bị.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onSeed}
            disabled={seeding}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#303030] disabled:opacity-50"
          >
            <Database className="w-3.5 h-3.5" />
            <span>{seeding ? 'Đang khởi tạo…' : 'Khởi tạo dữ liệu mẫu'}</span>
          </button>
          <button
            onClick={onBackup}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] hover:opacity-90"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Xuất bản sao lưu JSON</span>
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <div
            key={k.label}
            className="p-5 rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515]"
          >
            <p className="font-mono tabular-nums text-2xl sm:text-3xl font-medium">
              {k.value.toLocaleString('vi-VN')}
            </p>
            <p className="text-xs text-[#777777] dark:text-[#A0A0A0] mt-1">{k.label}</p>
          </div>
        ))}
      </div>

      {/* Views Over Time Chart */}
      <div className="p-6 rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-editorial text-2xl">Lượt truy cập theo thời gian</h3>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F5F5F5] dark:bg-[#0A0A0A]">
            {([
              ['day', '7 ngày'],
              ['week', '14 ngày'],
              ['month', '30 ngày'],
            ] as const).map(([val, label]) => (
              <button
                key={val}
                onClick={() => setRange(val)}
                className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors ${
                  range === val
                    ? 'bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111]'
                    : 'text-[#777777] dark:text-[#A0A0A0]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.18)" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#808080' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#808080' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#151515',
                  border: '1px solid #2B2B2B',
                  borderRadius: '12px',
                  color: '#F5F5F5',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="views"
                name="Tổng lượt xem"
                stroke="#808080"
                fill="rgba(128,128,128,0.18)"
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="homeViews"
                name="Trang chủ"
                stroke="#111111"
                fill="rgba(17,17,17,0.08)"
                strokeWidth={1.5}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Top Posts Chart */}
      {topPosts.length > 0 && (
        <div className="p-6 rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] space-y-5">
          <h3 className="font-editorial text-2xl">Bài viết được yêu thích nhiều nhất</h3>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topPosts} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.18)" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#808080' }} />
                <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 11, fill: '#808080' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#151515',
                    border: '1px solid #2B2B2B',
                    borderRadius: '12px',
                    color: '#F5F5F5',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="likes" name="Yêu thích" fill="#111111" radius={[0, 6, 6, 0]} />
                <Bar dataKey="views" name="Lượt xem" fill="#808080" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
