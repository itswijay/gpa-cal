import { useState, useEffect } from 'react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts'
import { motion } from 'framer-motion'
import { X, TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { GoalTracker } from './GoalTracker'
import type { ClassBoundary } from '../../../domain/gpa/degreeClass'

interface GPAData {
  semester: string
  gpa: number
  credits: number
}

interface GPAChartProps {
  data: GPAData[]
  /** The GPA shown on the main page, passed on to the Goal Tracker. */
  shownGpa?: number
  /** True when the degree uses year-weighted FGPA. */
  isYearWeighted?: boolean
  /** The degree's class rules, when known. */
  classBoundaries?: ClassBoundary[] | null
  onClose: () => void
}

interface CustomTooltipProps {
  active?: boolean
  payload?: Array<{
    dataKey: string
    value: number
    name: string
  }>
  label?: string
}

const CustomTooltip = ({ active, payload, label }: CustomTooltipProps) => {
  if (active && payload && payload.length) {
    const gpaPayload = payload.find((p) => p.dataKey === 'GPA')
    if (gpaPayload) {
      return (
        <div className="bg-card border border-border rounded-lg p-2 shadow-lg">
          <p className="text-sm font-medium text-foreground">{label}</p>
          <p className="text-sm text-primary">
            GPA: {gpaPayload.value.toFixed(3)}
          </p>
        </div>
      )
    }
  }
  return null
}

export function GPAChart({
  data,
  shownGpa,
  isYearWeighted = false,
  classBoundaries = null,
  onClose,
}: GPAChartProps) {
  const { userProfile, updateTargetGPA } = useAuth()
  const targetGPA = userProfile?.targetGPA ?? null
  const [isMounted, setIsMounted] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsMounted(true)
    }, 250)
    return () => clearTimeout(timer)
  }, [])

  // Transform data for chart display
  const chartData = data.map((item) => ({
    semester: item.semester,
    GPA: parseFloat(item.gpa.toString()),
  }))

  // Calculate statistics
  const gpas = data.map((d) => d.gpa)
  const avgGPA = (gpas.reduce((a, b) => a + b, 0) / gpas.length).toFixed(3)
  const maxGPA = Math.max(...gpas).toFixed(3)
  const minGPA = Math.min(...gpas).toFixed(3)
  const totalCredits = data.reduce((sum, d) => sum + d.credits, 0)

  // Determine trend
  const trend =
    chartData.length > 1
      ? chartData[chartData.length - 1].GPA > chartData[0].GPA
        ? 'up'
        : chartData[chartData.length - 1].GPA < chartData[0].GPA
        ? 'down'
        : 'stable'
      : 'stable'

  // Determine trend icon and label
  const getTrendIndicator = () => {
    switch (trend) {
      case 'up':
        return {
          icon: TrendingUp,
          text: 'Improving',
          colorClass: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20 dark:bg-emerald-500/5 dark:border-emerald-500/10',
        }
      case 'down':
        return {
          icon: TrendingDown,
          text: 'Declining',
          colorClass: 'text-red-500 bg-red-500/10 border-red-500/20 dark:bg-red-500/5 dark:border-red-500/10',
        }
      default:
        return {
          icon: Minus,
          text: 'Stable',
          colorClass: 'text-blue-500 bg-blue-500/10 border-blue-500/20 dark:bg-blue-500/5 dark:border-blue-500/10',
        }
    }
  }

  const trendIndicator = getTrendIndicator()

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.4 }}
      className="w-full mt-8 p-4 sm:p-6 bg-card border border-border rounded-lg shadow-sm"
    >
      {/* Header with Close Button */}
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg sm:text-xl font-bold">GPA Progress Analytics</h2>
        <button
          onClick={onClose}
          className="p-1 hover:bg-muted rounded-md transition-colors"
          title="Close analytics"
        >
          <X className="w-5 h-5 text-muted-foreground hover:text-foreground" />
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <div className="bg-muted/50 p-3 rounded-lg flex flex-col justify-between">
          <p className="text-xs text-muted-foreground mb-1">Average Semester GPA</p>
          <p className="text-lg sm:text-xl font-bold text-primary">{avgGPA}</p>
        </div>
        <div className="bg-muted/50 p-3 rounded-lg flex flex-col justify-between">
          <p className="text-xs text-muted-foreground mb-1">Highest GPA</p>
          <p className="text-lg sm:text-xl font-bold text-green-500">
            {maxGPA}
          </p>
        </div>
        <div className="bg-muted/50 p-3 rounded-lg flex flex-col justify-between">
          <p className="text-xs text-muted-foreground mb-1">Lowest GPA</p>
          <p className="text-lg sm:text-xl font-bold text-red-500">{minGPA}</p>
        </div>
        <div className="bg-muted/50 p-3 rounded-lg flex flex-col justify-between">
          <p className="text-xs text-muted-foreground mb-1">Total Credits</p>
          <p className="text-lg sm:text-xl font-bold text-blue-500">
            {totalCredits}
          </p>
        </div>
      </div>

      {/* Trend Indicator */}
      <div className="mb-6 flex justify-center">
        <div className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs sm:text-sm font-semibold shadow-sm transition-all duration-200 ${trendIndicator.colorClass}`}>
          <trendIndicator.icon className="w-4 h-4 shrink-0" />
          <span>{trendIndicator.text}</span>
        </div>
      </div>

      {/* Chart */}
      <div className="w-full h-64 sm:h-96">
        {isMounted && (
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <LineChart
              data={chartData}
              margin={{ top: 5, right: 30, left: 0, bottom: 5 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="hsl(var(--muted-foreground) / 0.2)"
                vertical={true}
                horizontal={true}
              />
              <XAxis
                dataKey="semester"
                stroke="hsl(var(--muted-foreground) / 0.5)"
                style={{ fontSize: '13px', fontWeight: '500' }}
                type="category"
                padding={{ left: 30, right: 30 }}
                tick={{ fill: 'hsl(var(--muted-foreground) / 0.7)' }}
              />
              <YAxis
                stroke="hsl(var(--muted-foreground) / 0.5)"
                style={{ fontSize: '13px', fontWeight: '500' }}
                domain={[0, 4]}
                padding={{ top: 20, bottom: 20 }}
                tick={{ fill: 'hsl(var(--muted-foreground) / 0.7)' }}
              />
              <Tooltip
                content={<CustomTooltip />}
                cursor={{
                  stroke: 'hsl(var(--muted-foreground) / 0.5)',
                  strokeWidth: 1.5,
                }}
              />
              <Legend
                wrapperStyle={{
                  paddingTop: '20px',
                  color: '#10b981',
                }}
                formatter={() => ' Your GPA Progress'}
              />
              <Line
                type="monotone"
                dataKey="GPA"
                stroke="#10b981"
                strokeWidth={3}
                dot={{
                  fill: '#10b981',
                  stroke: '#10b981',
                  strokeWidth: 2,
                  r: 6,
                }}
                activeDot={{
                  r: 8,
                  fill: '#059669',
                  stroke: '#10b981',
                  strokeWidth: 2.5,
                }}
                isAnimationActive={true}
                animationDuration={800}
                connectNulls={true}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {targetGPA !== null && (
                <ReferenceLine
                  y={targetGPA}
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  label={{
                    value: `Target: ${targetGPA.toFixed(2)}`,
                    position: 'insideBottomRight',
                    offset: 10,
                    fill: 'hsl(var(--primary))',
                    fontSize: '12px',
                    fontWeight: '600',
                  }}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Insights Text */}
      <div className="mt-6 p-3 bg-muted/30 rounded-lg">
        <p className="text-center text-xs sm:text-sm text-muted-foreground">
          {chartData.length} semester{chartData.length > 1 ? 's' : ''} of data •
          Track your academic journey over time
        </p>
      </div>

      {/* Goal Setting & Tracker Section */}
      <GoalTracker
        completedSemesters={data}
        shownGpa={shownGpa}
        isEstimate={isYearWeighted}
        classBoundaries={classBoundaries}
        targetGPA={targetGPA}
        onSaveTargetGPA={updateTargetGPA}
      />
    </motion.div>
  )
}
