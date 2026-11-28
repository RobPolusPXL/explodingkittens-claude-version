using ExplodingKittens.Core.PlayerAggregate.Contracts;
using ExplodingKittens.Core.TableAggregate.Contracts;
using ExplodingKittens.Core.UserAggregate;

namespace ExplodingKittens.Core.TableAggregate;

/// <inheritdoc cref="ITableFactory"/>
internal class TableFactory : ITableFactory
{
    private readonly IGamePlayStrategy _gamePlayStrategy;

    public TableFactory(IGamePlayStrategy gamePlayStrategy)
    {
        _gamePlayStrategy = gamePlayStrategy;
    }

    public ITable CreateNewForUser(User user, ITablePreferences preferences)
    {
        var table = new Table(Guid.NewGuid(), preferences);
        table.Join(user);
        if (preferences.NumberOfArtificialPlayers > 0)
        {
            table.LetArtificialPlayersJoin(_gamePlayStrategy);
        }
        return table;
    }
}
