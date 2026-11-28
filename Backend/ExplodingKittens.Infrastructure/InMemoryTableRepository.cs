using ExplodingKittens.Core.TableAggregate.Contracts;
using ExplodingKittens.Core.Util;
using ExplodingKittens.Infrastructure.Util;

namespace ExplodingKittens.Infrastructure;

/// <inheritdoc cref="ITableRepository"/>
internal class InMemoryTableRepository : ITableRepository
{
    private readonly ExpiringDictionary<Guid, ITable> _tableDictionary;

    public InMemoryTableRepository()
    {
        _tableDictionary = new ExpiringDictionary<Guid, ITable>(TimeSpan.FromMinutes(15));
    }

    public void Add(ITable table)
    {
        _tableDictionary.AddOrReplace(table.Id, table);
    }

    public ITable Get(Guid tableId)
    {
        if (_tableDictionary.TryGetValue(tableId, out ITable? table))
        {
            return table!;
        }
        throw new DataNotFoundException();
    }

    public void Remove(Guid tableId)
    {
        _tableDictionary.TryRemove(tableId, out ITable? _);
    }

    public IList<ITable> FindTablesWithAvailableSeats(ITablePreferences preferences)
    {
        return _tableDictionary.Values
            .Where(table => table.Preferences.Equals(preferences)
                            && table.HasAvailableSeat
                            && table.GameId == Guid.Empty)
            .ToList();
    }
}